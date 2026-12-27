const mongoose = require('mongoose');
const Application = require('../models/Application');
const Vacancy = require('../models/Vacancy');
const Internship = require('../models/Internship');
const Company = require('../models/Company');
const StudentProfile = require('../models/StudentProfile');
const { IN_PROGRESS, OPEN_APPLICATION } = require('../config/transitions');
const { checkTransition } = require('./statusService');
const { acceptsApplications, isFull, requireApprovedCompany } = require('./vacancyService');
const { findStudents, withoutCgpa, companyOf } = require('./peopleService');
const { sendUpdate } = require('./emailService');
const Interview = require('../models/Interview');
const { applicationChanged, notify, notifyOfficers, recruiterOf } = require('./notificationService');
const { matchSkills } = require('./matchService');
const { checkPeriod, today } = require('./dateService');
const { badRequest, conflict, notFound } = require('./errors');

// The only place that changes the status of an application.
async function changeStatus(application, to, { actor, by, comment, set = {}, session = null }) {
  const from = application.status;
  checkTransition('application', from, to, actor);
  const updated = await Application.findOneAndUpdate(
    { _id: application._id, status: from },
    { $set: { ...set, status: to }, $push: { statusHistory: { from, to, by, comment, at: new Date() } } },
    { returnDocument: 'after', session, runValidators: true }
  );
  if (!updated) throw conflict('INVALID_STATUS', 'This application was just changed. Please reload the page');
  // Once the application moves on, an interview that has not happened yet is no longer needed.
  if (from === 'Interview') {
    await Interview.updateMany({ application: application._id, status: 'Scheduled', endTime: { $gt: new Date() } }, { status: 'Cancelled' }, { session });
  }
  await applicationChanged(application, to, actor, session);
  return updated;
}

/** Withdraws a student's open applications, because they now have a placement. */
async function withdrawOthers(studentId, by, comment, session, exceptId = null) {
  const others = await Application.find({ student: studentId, _id: { $ne: exceptId }, status: { $in: OPEN_APPLICATION } }).session(session);
  for (const other of others) await changeStatus(other, 'Withdrawn', { actor: 'student', by, comment, session });
}

const internshipInProgress = () =>
  conflict('INTERNSHIP_IN_PROGRESS', 'You already have an internship or a request in progress');

async function requireNoInternship(studentId, session = null) {
  if (await Internship.exists({ student: studentId, status: { $in: IN_PROGRESS } }).session(session)) throw internshipInProgress();
}

async function toViews(user, applications) {
  const [vacancies, companies, students] = await Promise.all([
    Vacancy.find({ _id: { $in: applications.map((a) => a.vacancy) } }),
    Company.find({ _id: { $in: applications.map((a) => a.company) } }, 'name'),
    user.role === 'recruiter' ? findStudents(applications.map((a) => a.student)) : new Map()
  ]);
  const vacancyById = new Map(vacancies.map((v) => [String(v._id), v]));
  const companyById = new Map(companies.map((c) => [String(c._id), c.name]));
  return applications.map((a) => {
    const vacancy = vacancyById.get(String(a.vacancy));
    const student = withoutCgpa(students.get(String(a.student)));
    return {
      id: a._id, status: a.status, offer: a.offer, appliedAt: a.createdAt, statusHistory: a.statusHistory,
      companyName: companyById.get(String(a.company)),
      vacancy: { id: vacancy._id, title: vacancy.title, mode: vacancy.mode, seats: vacancy.seats, filledSeats: vacancy.filledSeats },
      student,
      ...(student && { match: matchSkills(student.skills, vacancy.requiredSkills) })
    };
  });
}

async function listApplications(user, { vacancy }) {
  const filter = user.role === 'student' ? { student: user._id } : { company: await companyOf(user) };
  if (vacancy) filter.vacancy = vacancy;
  return toViews(user, await Application.find(filter).sort({ createdAt: -1 }));
}

async function findForUser(user, id) {
  const owner = user.role === 'student' ? { student: user._id } : { company: await companyOf(user) };
  const application = mongoose.isValidObjectId(id) ? await Application.findOne({ _id: id, ...owner }) : null;
  if (!application) throw notFound('Application not found');
  return application;
}

const getApplication = async (user, id) => (await toViews(user, [await findForUser(user, id)]))[0];

async function apply(user, vacancyId) {
  const vacancy = await Vacancy.findById(vacancyId).populate('company', 'status');
  if (!vacancy || vacancy.status === 'Draft') throw notFound('Vacancy not found');
  if (await Application.exists({ student: user._id, vacancy: vacancy._id })) {
    throw conflict('ALREADY_APPLIED', 'You already applied to this vacancy');
  }
  if (vacancy.company.status !== 'Approved' || !acceptsApplications(vacancy)) {
    throw conflict('VACANCY_CLOSED', 'This vacancy no longer accepts applications');
  }
  const profile = await StudentProfile.findOne({ user: user._id });
  if (!profile.contact || !profile.cvFile) {
    throw conflict('PROFILE_INCOMPLETE', 'Add your contact number and CV to your profile before you apply');
  }
  await requireNoInternship(user._id);
  try {
    const application = await Application.create({
      student: user._id, vacancy: vacancy._id, company: vacancy.company._id,
      statusHistory: [{ to: 'Applied', by: user._id }]
    });
    await notify(await recruiterOf(vacancy.company._id), `New application: ${vacancy.title}`, `/recruiter/applicants?vacancy=${vacancy._id}`);
    return (await toViews(user, [application]))[0];
  } catch (err) {
    if (err.code === 11000) throw conflict('ALREADY_APPLIED', 'You already applied to this vacancy');
    throw err;
  }
}

async function makeOffer(user, application, offer, confirmExtraOffer) {
  checkTransition('application', application.status, 'Offered', 'recruiter');
  await requireApprovedCompany(application.company);
  if (!offer) throw badRequest('INVALID_INPUT', 'Fill in the offer');
  const errors = checkPeriod(offer);
  if (errors) throw badRequest('INVALID_INPUT', 'Check the dates', errors);

  const vacancy = await Vacancy.findById(application.vacancy);
  if (isFull(vacancy)) throw conflict('VACANCY_FULL', 'All seats of this vacancy are filled');
  const freeSeats = vacancy.seats - vacancy.filledSeats;
  const waiting = await Application.countDocuments({ vacancy: vacancy._id, status: 'Offered' });
  if (waiting >= freeSeats && confirmExtraOffer !== true) {
    throw conflict('CONFIRM_EXTRA_OFFER',
      `${waiting} ${waiting === 1 ? 'offer is' : 'offers are'} already waiting for ${freeSeats} free ${freeSeats === 1 ? 'seat' : 'seats'}. The first student to accept gets the seat`);
  }
  return changeStatus(application, 'Offered', { actor: 'recruiter', by: user._id, set: { offer } });
}

/** Everything here happens together, or nothing does. */
async function acceptOffer(user, id) {
  try {
    return await mongoose.connection.transaction(async (session) => {
      const application = await Application.findById(id).session(session);
      checkTransition('application', application.status, 'Accepted', 'student');
      if (application.offer.startDate < today()) {
        throw conflict('OFFER_EXPIRED', 'The start date of this offer has passed, so it can no longer be accepted');
      }
      await requireNoInternship(user._id, session);
      const company = await Company.findById(application.company).session(session);
      if (company.status !== 'Approved') {
        throw conflict('COMPANY_SUSPENDED', 'This company is suspended, so its offer cannot be accepted now');
      }
      // Takes a seat only while one is free. Two students at the same moment cannot both pass.
      const seat = await Vacancy.updateOne(
        { _id: application.vacancy, $expr: { $lt: ['$filledSeats', '$seats'] } }, { $inc: { filledSeats: 1 } }, { session });
      if (!seat.modifiedCount) throw conflict('VACANCY_FULL', 'Another student has taken the last seat');

      const accepted = await changeStatus(application, 'Accepted', { actor: 'student', by: user._id, session });
      await withdrawOthers(user._id, user._id, 'Another offer was accepted', session, application._id);

      const vacancy = await Vacancy.findById(application.vacancy).session(session);
      const [internship] = await Internship.create([{
        ...application.offer.toObject(), student: user._id, source: 'Platform', company: company._id,
        application: application._id, vacancy: vacancy._id, role: vacancy.title, description: vacancy.description,
        statusHistory: [{ to: 'Pending approval', by: user._id }]
      }], { session });
      await notifyOfficers(`A placement waits for your approval: ${vacancy.title} at ${company.name}`, `/officer/placements/${internship._id}`, session);
      return accepted;
    });
  } catch (err) {
    if (err.code === 11000) throw internshipInProgress();
    throw err;
  }
}

async function updateStatus(user, id, { status, offer, confirmExtraOffer }) {
  const application = await findForUser(user, id);
  const actor = user.role;
  let updated;
  if (actor === 'recruiter' && status === 'Offered') updated = await makeOffer(user, application, offer, confirmExtraOffer);
  else if (actor === 'student' && status === 'Accepted') updated = await acceptOffer(user, application._id);
  else updated = await changeStatus(application, status, { actor, by: user._id });

  const [view] = await toViews(user, [updated]);
  if (status === 'Offered') {
    await sendUpdate(view.student.email, `Offer from ${view.companyName}`,
      `${view.companyName} offers you the internship "${view.vacancy.title}". Sign in to accept or decline it.`);
  }
  return view;
}

module.exports = {
  listApplications, getApplication, apply, updateStatus, withdrawOthers, changeStatus, findForUser, toViews, requireNoInternship, internshipInProgress
};
