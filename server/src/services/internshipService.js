const mongoose = require('mongoose');
const Internship = require('../models/Internship');
const Vacancy = require('../models/Vacancy');
const Company = require('../models/Company');
const FacultyProfile = require('../models/FacultyProfile');
const { IN_PROGRESS } = require('../config/transitions');
const { MIN_INTERNSHIP_DAYS, eligibility, FREE_EMAIL_DOMAINS } = require('../config/constants');
const { checkTransition } = require('./statusService');
const { findStudents, withoutCgpa, findFaculty, companyOf, recruiterEmail } = require('./peopleService');
const { requireNoInternship, withdrawOthers, internshipInProgress } = require('./applicationService');
const { approveHost } = require('./hostService');
const Document = require('../models/Document');
const StudentProfile = require('../models/StudentProfile');
const { fitsField } = require('./matchService');
const { internshipChanged, supervisorAssigned, notify, notifyOfficers } = require('./notificationService');
const { FINAL, UPLOADED, startForms } = require('../config/documents');
const work = require('./workService');
const { saveEvaluation, evaluationsOf, findResult } = require('./evaluationService');
const { evaluationDue } = require('./scheduleService');
const { createToken } = require('./tokenService');
const { sendInvitation, sendUpdate } = require('./emailService');
const { checkPeriod, lengthInDays, today } = require('./dateService');
const { badRequest, conflict, notFound } = require('./errors');

// The only place that changes the status of an internship.
async function changeStatus(internship, to, { actor, by, comment, set = {}, where = {}, session = null }) {
  const from = internship.status;
  checkTransition('internship', from, to, actor);
  const updated = await Internship.findOneAndUpdate(
    { ...where, _id: internship._id, status: from },
    { $set: { ...set, status: to }, $push: { statusHistory: { from, to, by, comment, at: new Date() } } },
    { returnDocument: 'after', session, runValidators: true }
  );
  if (!updated) throw conflict('INVALID_STATUS', 'This placement was just changed. Please reload the page');
  await internshipChanged(updated, to, session);
  return updated;
}

// The officer must have approved both uploaded forms before an internship can start.
const formKeys = Object.keys(startForms);
const READY = Object.fromEntries(formKeys.map((key) => [`forms.${key}.review.decision`, 'Approved']));
const isReady = ({ forms }) => formKeys.every((key) => forms?.[key]?.review?.decision === 'Approved');

/** Sent once, when the internship ends, because only one request can make that change. */
async function askForEvaluation(internship) {
  const student = (await findStudents([internship.student])).get(String(internship.student));
  const email = await recruiterEmail(internship.company);
  if (!email) return;
  await sendUpdate(email, `Please evaluate ${student.name}`,
    `The internship of ${student.name} has ended. Sign in and open "Interns" to fill in the evaluation form. It is due on ${evaluationDue(internship)}.`);
}

async function sendResultNotice(internship) {
  const student = (await findStudents([internship.student])).get(String(internship.student));
  await sendUpdate(student.email, 'Your internship result is ready', 'All marks are in. Sign in to see your result.');
}

/** Makes the changes that depend on the date or on finished work. There is no background timer, so this runs whenever an internship is loaded. */
async function updateByDate(internship) {
  try {
    if (internship.status === 'Awaiting agreement' && internship.startDate <= today() && isReady(internship)) {
      // READY is checked again by the database, because someone may have changed the record just now.
      internship = await changeStatus(internship, 'Active', { actor: 'system', where: READY });
    }
    if (internship.status === 'Active' && internship.endDate < today()) {
      internship = await changeStatus(internship, 'Documents due', { actor: 'system' });
      await askForEvaluation(internship);
    }
    if (internship.status === 'Documents due') {
      const ready = await Document.countDocuments({ internship: internship._id, type: { $in: FINAL }, status: { $ne: 'Draft' } });
      if (ready === FINAL.length) internship = await changeStatus(internship, 'Under evaluation', { actor: 'system' });
    }
    if (internship.status === 'Under evaluation') {
      const { status, ...result } = (await findResult(internship)) ?? {};
      if (status) {
        internship = await changeStatus(internship, status, { actor: 'system', set: { result } });
        await sendResultNotice(internship);
      }
    }
    return internship;
  } catch (err) {
    // Another request made the same change first, so its result is used.
    if (err.code === 'INVALID_STATUS') return Internship.findById(internship._id);
    throw err;
  }
}

/** Brings every internship up to date before the statistics count them. */
async function refreshAll() {
  const open = await Internship.find({ status: { $in: ['Awaiting agreement', 'Active', 'Documents due', 'Under evaluation'] } });
  await Promise.all(open.map(updateByDate));
}

async function ownFilter(user) {
  switch (user.role) {
    case 'officer': return {};
    case 'student': return { student: user._id };
    case 'faculty': return { facultySupervisor: user._id };
    default: return { company: await companyOf(user) };
  }
}

async function toViews(user, internships, { full = false } = {}) {
  const [students, faculty, companies, works, evaluations] = await Promise.all([

    findStudents(internships.map((i) => i.student)),
    findFaculty(internships.map((i) => i.facultySupervisor).filter(Boolean)),
    Company.find({ _id: { $in: internships.map((i) => i.company).filter(Boolean) } }, 'name status'),
    work.workOf(user, internships, full),
    evaluationsOf(user, internships)
  ]);
  const companyById = new Map(companies.map((c) => [String(c._id), c]));
  return internships.map((i) => {
    const { __v, _id, company, host, forms, result, remindedOn, ...fields } = i.toObject();
    const student = students.get(String(i.student));
    const found = companyById.get(String(company));
    const shown = user.role === 'recruiter' ? hideResult(fields) : fields;
    return {
      ...shown,
      shownStatus: shownStatus({ status: shown.status, forms }),
      ...works.get(String(_id)),
      evaluations: evaluations.get(String(_id)),
      // The totals show the marks of the others, so only the officer and the student get them.
      ...(['officer', 'student'].includes(user.role) && result?.total !== undefined && { result }),
      ...(user.role === 'officer' && { remindedOn }),
      id: _id,
      student: ['officer', 'student'].includes(user.role) ? student : withoutCgpa(student),
      facultySupervisor: faculty.get(String(i.facultySupervisor)),
      companyName: found?.name ?? host?.companyName,
      days: lengthInDays(i.startDate, i.endDate),
      ...(user.role !== 'recruiter' && { forms: work.shownForms(forms) }), // They show the CGPA.
      // Only the student who wrote the request and the officer who checks it need the host's details.
      ...(['officer', 'student'].includes(user.role) && i.source === 'Self-arranged' && {
        host: { ...host, freeEmail: FREE_EMAIL_DOMAINS.includes(host.contactEmail.split('@')[1]) }
      }),
      ...(user.role === 'officer' && { checks: approvalChecks(i, student, found) })
    };
  });
}

/** The company learns that the internship is finished, but not whether the student passed. */
function hideResult(fields) {
  const hide = (status) => (['Passed', 'Failed'].includes(status) ? 'Completed' : status);
  return { ...fields, status: hide(fields.status), statusHistory: fields.statusHistory.map((s) => ({ ...s, to: hide(s.to) })) };
}

/**
 * What people see as the status. Between the supervisor and the start it follows the two forms. The stored status
 * stays "Awaiting agreement" until the start date, so these words need no extra status changes.
 */
function shownStatus({ status, forms }) {
  if (status !== 'Awaiting agreement') return status;
  const submitted = formKeys.map((key) => forms?.[key]).filter((form) => form?.file);
  if (isReady({ forms })) return 'Approved';
  if (submitted.some((form) => form.review?.decision === 'Changes asked')) return 'Changes asked';
  return submitted.length ? 'Documents submitted' : status;
}

/** What the officer has to see as correct before approving. */
function approvalChecks(internship, student, company) {
  return {
    semesters: student.completedSemesters >= eligibility.minSemesters,
    cgpa: student.cgpa >= eligibility.minCgpa,
    length: lengthInDays(internship.startDate, internship.endDate) >= MIN_INTERNSHIP_DAYS,
    // A self-arranged host is checked during the approval itself.
    company: company ? company.status === 'Approved' : null
  };
}

async function listInternships(user, { status }) {
  const found = await Internship.find(await ownFilter(user)).sort({ createdAt: -1 });
  const internships = await Promise.all(found.map(updateByDate));
  return toViews(user, internships.filter((i) => !status || i.status === status));
}

async function findForUser(user, id) {
  const internship = mongoose.isValidObjectId(id) ? await Internship.findOne({ _id: id, ...(await ownFilter(user)) }) : null;
  if (!internship) throw notFound('Internship not found');
  return updateByDate(internship);
}

const viewOne = async (user, internship) => (await toViews(user, [internship], { full: true }))[0];
const getInternship = async (user, id) => viewOne(user, await findForUser(user, id));

async function requestSelfArranged(user, data) {
  const errors = checkPeriod(data);
  if (errors) throw badRequest('INVALID_INPUT', 'Check the dates', errors);
  if (data.contactEmail === user.email) {
    throw badRequest('INVALID_INPUT', 'Check the contact', { contactEmail: 'Enter the email of the company contact, not your own' });
  }
  await requireNoInternship(user._id);
  const { companyName, website, registrationType, registrationNo, contactName, contactEmail, supervisorName, ...details } = data;
  try {
    const internship = await Internship.create({
      ...details, student: user._id, source: 'Self-arranged',
      siteSupervisor: { name: supervisorName, email: contactEmail },
      host: {
        companyName, website, contactName, contactEmail,
        ...(registrationNo && { registrationType, registrationNo })
      },
      statusHistory: [{ to: 'Pending approval', by: user._id }]
    });
    await notifyOfficers(`A placement waits for your approval: ${internship.role} at ${companyName}`, `/officer/placements/${internship._id}`);
    return viewOne(user, internship);
  } catch (err) {
    if (err.code === 11000) throw internshipInProgress();
    throw err;
  }
}

/** Faculty supervisors with their expertise and how many interns they have now. */
async function listSupervisors() {
  const profiles = await FacultyProfile.find().populate('user', 'emailVerified active').sort({ name: 1 });
  const counts = await Internship.aggregate([
    { $match: { status: { $in: IN_PROGRESS }, facultySupervisor: { $ne: null } } },
    { $group: { _id: '$facultySupervisor', count: { $sum: 1 } } }
  ]);
  const byUser = new Map(counts.map((c) => [String(c._id), c.count]));
  return profiles.filter((p) => p.user.emailVerified && p.user.active).map((p) => ({
    id: p.user._id, name: p.name, designation: p.designation, expertise: p.expertise, maxInterns: p.maxInterns,
    interns: byUser.get(String(p.user._id)) ?? 0
  }));
}

/**
 * For one internship: expertise that fits the student's preferred field first, then the fewest interns.
 * Supervisors who are full are left out. Without an internship, everyone is listed by name.
 */
async function suggestSupervisors(internshipId) {
  const supervisors = await listSupervisors();
  const internship = internshipId && (await Internship.findById(internshipId));
  if (!internship) return supervisors;
  const field = (await StudentProfile.findOne({ user: internship.student }))?.preferredField;
  return supervisors.filter((s) => s.interns < s.maxInterns && !s.id.equals(internship.facultySupervisor))
    .map((s) => ({ ...s, match: fitsField(s.expertise, field) }))
    .sort((a, b) => Number(b.match) - Number(a.match) || a.interns - b.interns);
}

async function requireFreeSupervisor(id) {
  const supervisor = (await listSupervisors()).find((s) => String(s.id) === String(id));
  if (!supervisor) throw badRequest('INVALID_INPUT', 'Choose a supervisor', { facultySupervisor: 'Choose a faculty supervisor from the list' });
  if (supervisor.interns >= supervisor.maxInterns) {
    throw conflict('SUPERVISOR_FULL', `${supervisor.name} already has ${supervisor.maxInterns} interns`);
  }
}

/** The seat of a platform placement becomes free again. */
const freeSeat = (internship, session) =>
  internship.vacancy && Vacancy.updateOne({ _id: internship.vacancy, filledSeats: { $gt: 0 } }, { $inc: { filledSeats: -1 } }, { session });

async function approve(officer, internship, data) {
  const { isSummer = false, facultySupervisor } = data;
  checkTransition('internship', internship.status, 'Awaiting supervisor', 'officer');
  const { checks } = await viewOne(officer, internship);
  if (Object.values(checks).includes(false)) {
    throw conflict('CHECKS_FAILED', 'This placement does not pass every check, so it cannot be approved');
  }
  if (facultySupervisor) await requireFreeSupervisor(facultySupervisor);

  let invited;
  const updated = await mongoose.connection.transaction(async (session) => {
    const set = { isSummer };
    if (internship.source === 'Self-arranged') {
      const result = await approveHost(officer, internship.host, data, session);
      set.company = result.company._id;
      invited = result.invited;
      await withdrawOthers(internship.student, officer._id, 'A self-arranged internship was approved', session);
    }
    const approved = await changeStatus(internship, 'Awaiting supervisor', { actor: 'officer', by: officer._id, set, session });
    if (!facultySupervisor) return approved;
    return changeStatus(approved, 'Awaiting agreement', { actor: 'officer', by: officer._id, set: { facultySupervisor }, session });
  });
  // The email goes out only after everything is saved.
  let emailSent;
  if (invited) {
    const token = await createToken(invited._id, 'invitation');
    emailSent = await sendInvitation(invited.email, internship.host.contactName, token, internship.host.companyName);
  }
  return { updated, emailSent };
}

/** Ends a placement early, with a reason, and gives its seat back. */
const end = (officer, internship, status, comment) => {
  checkTransition('internship', internship.status, status, 'officer');
  if (!comment) throw badRequest('INVALID_INPUT', 'Please give a reason', { comment: 'Tell the student why' });
  return mongoose.connection.transaction(async (session) => {
    const updated = await changeStatus(internship, status, { actor: 'officer', by: officer._id, comment, session });
    await freeSeat(internship, session);
    return updated;
  });
};

async function notifyStudent(view, subject, text) {
  await sendUpdate(view.student.email, subject, text);
}

async function reviewPlacement(officer, id, { decision, comment, ...data }) {
  const internship = await findForUser(officer, id);
  if (decision === 'Reject') {
    const view = await viewOne(officer, await end(officer, internship, 'Rejected', comment));
    await notifyStudent(view, 'Your placement was not approved',
      `The Internship Office did not approve your placement at ${view.companyName}. Reason: ${comment}`);
    return view;
  }
  const { updated, emailSent } = await approve(officer, internship, data);
  const view = await viewOne(officer, updated);
  await notifyStudent(view, 'Your placement is approved', `The Internship Office approved your placement at ${view.companyName}.`);
  return { ...view, emailSent };
}

async function assignSupervisor(officer, id, facultySupervisor) {
  const internship = await findForUser(officer, id);
  if (String(internship.facultySupervisor) === String(facultySupervisor)) return viewOne(officer, internship);
  if (internship.status === 'Awaiting supervisor') {
    await requireFreeSupervisor(facultySupervisor);
    return viewOne(officer, await changeStatus(internship, 'Awaiting agreement',
      { actor: 'officer', by: officer._id, set: { facultySupervisor } }));
  }
  // A supervisor can be replaced until the marking starts.
  if (!['Awaiting agreement', 'Active', 'Documents due'].includes(internship.status)) {
    throw conflict('INVALID_STATUS', `A supervisor cannot be assigned while the placement is "${internship.status}"`);
  }
  await requireFreeSupervisor(facultySupervisor);
  // An agreement that was already uploaded has the name and signature of the old supervisor, so the student sends a new one.
  const outdated = internship.status === 'Awaiting agreement' && internship.forms?.agreement;
  const comment = 'Your faculty supervisor changed. Upload the agreement again, signed by the new supervisor.';
  const old = internship.facultySupervisor;
  const updated = await Internship.findOneAndUpdate({ _id: internship._id, status: internship.status, facultySupervisor: old },
    { $set: { facultySupervisor, ...(outdated && { 'forms.agreement.review': { by: officer._id, decision: 'Changes asked', comment, at: new Date() } }) } },
    { returnDocument: 'after' });
  if (!updated) throw conflict('INVALID_STATUS', 'This placement was just changed. Please reload the page');
  await supervisorAssigned(updated);
  const { name } = (await findStudents([updated.student])).get(String(updated.student));
  await notify(old, `${name} now has another faculty supervisor`, '/faculty/interns');
  if (outdated) await notify(updated.student, comment, '/student/documents');
  return viewOne(officer, updated);
}

/** The officer approves an uploaded form or asks for changes. */
async function reviewForm(officer, id, type, data) {
  if (!Object.hasOwn(startForms, type)) throw notFound('Form not found');
  const internship = await findForUser(officer, id);
  await work.reviewForm(officer, internship, type, data);
  const view = await reload(officer, internship); // The last approval may start the internship.
  const asked = data.decision === 'Changes asked';
  await notify(internship.student, `${startForms[type]}: ${asked ? 'changes asked' : 'approved'}${data.comment ? `. Comment: ${data.comment}` : ''}`,
    asked ? `/student/documents/${type}` : '/student/documents');
  if (asked) {
    await sendUpdate(view.student.email, `${startForms[type]}: changes asked`,
      `The Internship Office asks you to change this form and upload it again: ${data.comment}`);
  }
  return view;
}

async function updateStatus(officer, id, { status, comment }) {
  const internship = await findForUser(officer, id);
  if (status === 'Under evaluation') {
    // The final documents are missing, but the internship must not stay open forever.
    return viewOne(officer, await changeStatus(internship, status, { actor: 'officer', by: officer._id, comment }));
  }
  if (status !== 'Cancelled') {
    checkTransition('internship', internship.status, status, 'officer');
    throw conflict('INVALID_STATUS', 'Use the placement review for this change');
  }
  const view = await viewOne(officer, await end(officer, internship, status, comment));
  await notifyStudent(view, 'Your internship was cancelled',
    `The Internship Office cancelled your internship at ${view.companyName}. Reason: ${comment}`);
  return view;
}

/** The internship as it is after new work or marks, which may have started the evaluation or completed the result. */
const reload = async (user, internship) => viewOne(user, await updateByDate(await Internship.findById(internship._id)));

/** A progress report. The other documents are uploads. */
async function submitDocument(user, id, data) {
  const internship = await findForUser(user, id);
  await work.saveDocument(internship, { ...data, content: data.content ?? {} });
  return reload(user, internship);
}

async function submitUpload(user, id, type, file) {
  const internship = await findForUser(user, id);
  if (Object.hasOwn(startForms, type)) {
    await work.uploadForm(internship, type, file);
    const view = await reload(user, internship);
    await notifyOfficers(`${view.student.name} submitted a form: ${startForms[type]}`, `/officer/placements/${internship._id}`);
    return view;
  }
  if (UPLOADED.includes(type)) await work.uploadDocument(internship, type, file);
  else throw notFound('This document is not an upload');
  return reload(user, internship);
}

async function submitLog(user, id, week, file) {
  const internship = await findForUser(user, id);
  await work.createLog(internship, week, file);
  return reload(user, internship);
}

/** Finds a log or document and its internship. Work of someone else looks the same as work that does not exist. */
async function findWork(user, kind, id) {
  const record = await work.findRecord(kind, id);
  return { record, internship: await findForUser(user, record.internship) };
}

async function changeLog(user, id, file) {
  const { record, internship } = await findWork(user, 'logs', id);
  await work.updateLog(internship, record, file);
  return reload(user, internship);
}

/** The faculty supervisor by name, the site supervisor by company. */
const reviewerName = (user, view) => (user.role === 'faculty' ? view.facultySupervisor.name : view.companyName);

async function reviewWork(user, kind, id, data) {
  const { record, internship } = await findWork(user, kind, id);
  await work.review(user, internship, kind, record, data);
  const view = await reload(user, internship);
  await notify(internship.student, `${work.nameOf(kind, record)}: ${data.decision === 'Approved' ? 'approved' : 'changes asked'}`,
    kind === 'logs' ? '/student/logs' : '/student/documents');
  if (data.decision === 'Changes asked') await work.notifyChanges(view, kind, record, data.comment);
  // Weekly logs are left out, because a review every week for every intern would hide the rest.
  if (kind === 'documents') {
    await notifyOfficers(`${reviewerName(user, view)} ${data.decision === 'Approved' ? 'approved' : 'asked for changes to'} the ${work.nameOf(kind, record).toLowerCase()} of ${view.student.name}`,
      `/officer/placements/${internship._id}`);
  }
  return view;
}

async function evaluate(user, id, data) {
  const internship = await findForUser(user, id);
  await saveEvaluation(user, internship, data);
  const view = await reload(user, internship);
  if (user.role !== 'officer' && !data.draft) {
    await notifyOfficers(`${reviewerName(user, view)} submitted the marks of ${view.student.name}`, `/officer/marks/${internship._id}`);
  }
  return view;
}

/** At most one reminder a day. */
async function remindCompany(officer, id) {
  const internship = await findForUser(officer, id);
  const view = await viewOne(officer, internship);
  if (view.evaluations.company.submitted || !['Documents due', 'Under evaluation'].includes(internship.status)) {
    throw conflict('INVALID_STATUS', 'The company has no evaluation to complete');
  }
  const updated = await Internship.findOneAndUpdate({ _id: internship._id, remindedOn: { $ne: today() } },
    { $set: { remindedOn: today() } }, { returnDocument: 'after' });
  if (!updated) throw conflict('ALREADY_REMINDED', 'The company was already reminded today');
  await askForEvaluation(updated);
  return viewOne(officer, updated);
}

module.exports = {
  listInternships, getInternship, requestSelfArranged, suggestSupervisors, refreshAll, reviewPlacement, assignSupervisor, reviewForm,
  updateStatus, submitDocument, submitUpload, submitLog, changeLog, reviewWork, evaluate, remindCompany
};
