const mongoose = require('mongoose');
const Interview = require('../models/Interview');
const Application = require('../models/Application');
const Company = require('../models/Company');
const StudentProfile = require('../models/StudentProfile');
const { changeStatus, findForUser, toViews: applicationViews } = require('./applicationService');
const { requireApprovedCompany } = require('./vacancyService');
const { companyOf, findStudents } = require('./peopleService');
const { notify } = require('./notificationService');
const { sendUpdate } = require('./emailService');
const { clock, dayOf } = require('./dateService');
const { TIME_ZONE } = require('../config/constants');
const { badRequest, conflict, notFound } = require('./errors');

const clockTime = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' });
const longDay = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long' });
const describe = (interview) =>
  `${longDay.format(interview.startTime)}, ${clockTime.format(interview.startTime)} to ${clockTime.format(interview.endTime)}`;

/** Pakistan time from the form becomes a moment. It has no summer time, so the offset is fixed. */
function readTimes({ date, start, end }) {
  const startTime = new Date(`${date}T${start}:00+05:00`);
  const endTime = new Date(`${date}T${end}:00+05:00`);
  if (startTime <= new Date(clock.now())) throw badRequest('INVALID_INPUT', 'Check the time', { start: 'Choose a time in the future' });
  if (endTime <= startTime) throw badRequest('INVALID_INPUT', 'Check the time', { end: 'The end must be after the start' });
  return { startTime, endTime };
}

/** Two interviews clash when each one starts before the other ends. Back-to-back interviews do not. */
async function checkClash({ student, company, startTime, endTime }, exceptId, session) {
  const clash = await Interview.findOne({
    _id: { $ne: exceptId }, status: 'Scheduled', $or: [{ student }, { company }],
    startTime: { $lt: endTime }, endTime: { $gt: startTime }
  }).session(session);
  if (!clash) return;
  const from = clockTime.format(clash.startTime);
  const to = clockTime.format(clash.endTime);
  // The company must not learn where else the student has an interview.
  const own = clash.company.equals(company);
  const name = own && (await findStudents([clash.student])).get(String(clash.student)).name;
  const message = own
    ? `You are interviewing ${name} from ${from} to ${to}. Choose ${to} or later`
    : 'The student has another interview at this time. Choose another time';
  throw conflict('INTERVIEW_CLASH', 'This time is not free', { start: message });
}

/**
 * Two requests at the same moment could both find the time free. Each one therefore first changes
 * the company and the student, so MongoDB makes the second transaction wait and check again.
 */
async function lockCalendars({ student, company }, session) {
  await Company.updateOne({ _id: company }, { $inc: { interviewChanges: 1 } }, { session });
  await StudentProfile.updateOne({ user: student }, { $inc: { interviewChanges: 1 } }, { session });
}

async function toViews(user, interviews) {
  const applications = await Application.find({ _id: { $in: interviews.map((i) => i.application) } });
  const byId = new Map((await applicationViews(user, applications)).map((a) => [String(a.id), a]));
  return interviews.map((i) => {
    const application = byId.get(String(i.application));
    return {
      id: i._id, application: i.application, status: i.status, mode: i.mode, locationOrLink: i.locationOrLink,
      date: dayOf(i.startTime), start: clockTime.format(i.startTime), end: clockTime.format(i.endTime),
      companyName: application.companyName, vacancyTitle: application.vacancy.title,
      student: application.student && { name: application.student.name, email: application.student.email }
    };
  });
}

const ownFilter = async (user) => (user.role === 'student' ? { student: user._id } : { company: await companyOf(user) });

/** Interviews that are still to come, soonest first. */
async function listInterviews(user) {
  const filter = { ...(await ownFilter(user)), status: 'Scheduled', endTime: { $gt: new Date(clock.now()) } };
  return toViews(user, await Interview.find(filter).sort({ startTime: 1 }));
}

async function tellStudent(user, interview, what) {
  const [view] = await toViews(user, [interview]);
  const text = `${view.companyName} ${what} your interview for "${view.vacancyTitle}": ${describe(interview)} (Pakistan time)`;
  await notify(interview.student, text, '/student/applications');
  await sendUpdate(view.student.email, `Interview ${what}: ${view.vacancyTitle}`,
    `${text}.${interview.status === 'Scheduled' ? ` ${interview.mode}: ${interview.locationOrLink}` : ''}`);
  return view;
}

async function schedule(user, { application: applicationId, mode, locationOrLink, ...times }) {
  const application = await findForUser(user, applicationId);
  await requireApprovedCompany(application.company);
  if (!['Shortlisted', 'Interview'].includes(application.status)) {
    throw conflict('INVALID_STATUS', 'Only a shortlisted applicant can be interviewed');
  }
  const { student, company, _id } = application;
  const data = { application: _id, student, company, mode, locationOrLink, ...readTimes(times) };
  const created = await mongoose.connection.transaction(async (session) => {
    await lockCalendars(data, session);
    if (await Interview.exists({ application: _id, status: 'Scheduled', endTime: { $gt: new Date(clock.now()) } }).session(session)) {
      throw conflict('ALREADY_SCHEDULED', 'This applicant already has an interview. Move that one instead');
    }
    await checkClash(data, null, session);
    if (application.status === 'Shortlisted') await changeStatus(application, 'Interview', { actor: 'recruiter', by: user._id, session });
    return (await Interview.create([data], { session }))[0];
  });
  return tellStudent(user, created, 'scheduled');
}

/** Moves an interview to another time or place, or cancels it. */
async function updateInterview(user, id, { status, mode, locationOrLink, ...times }) {
  const interview = mongoose.isValidObjectId(id) ? await Interview.findOne({ _id: id, ...(await ownFilter(user)) }) : null;
  if (!interview) throw notFound('Interview not found');
  if (interview.status !== 'Scheduled' || interview.endTime <= new Date(clock.now())) {
    throw conflict('INVALID_STATUS', 'This interview is over or was cancelled');
  }
  const open = { _id: interview._id, status: 'Scheduled' };
  const change = status === 'Cancelled' ? { status } : { mode, locationOrLink, ...readTimes(times) };
  const updated = await mongoose.connection.transaction(async (session) => {
    if (status !== 'Cancelled') {
      await lockCalendars(interview, session);
      await checkClash({ student: interview.student, company: interview.company, ...change }, interview._id, session);
    }
    return Interview.findOneAndUpdate(open, { $set: change }, { returnDocument: 'after', session });
  });
  if (!updated) throw conflict('INVALID_STATUS', 'This interview was just changed. Please reload the page');
  return tellStudent(user, updated, status === 'Cancelled' ? 'cancelled' : 'moved');
}

module.exports = { listInterviews, schedule, updateInterview };
