const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const RecruiterProfile = require('../models/RecruiterProfile');
const Company = require('../models/Company');
const Internship = require('../models/Internship');
const Vacancy = require('../models/Vacancy');
const User = require('../models/User');
const { withInterviewState } = require('./interviewText');
const { notFound } = require('./errors');

/** Inside a transaction a failure undoes everything. Outside one, a lost notification must not break the action. */
async function notify(user, message, link, session = null, extra = {}) {
  if (!user) return;
  try {
    await Notification.create([{ ...extra, user, message, link }], { session });
  } catch (err) {
    if (session) throw err;
    console.error('Notification failed:', err.message);
  }
}

async function notifyOfficers(message, link, session = null) {
  const officers = await User.find({ role: 'officer', active: true }, '_id');
  for (const officer of officers) await notify(officer._id, message, link, session); // A transaction allows one step at a time.
}

const recruiterOf = async (company, session = null) => (await RecruiterProfile.findOne({ company }).session(session))?.user;

/** Tells the other side of an application about its new status. */
async function applicationChanged(application, to, actor, session) {
  const vacancy = await Vacancy.findById(application.vacancy, 'title').session(session);
  if (actor === 'student') {
    const messages = { Accepted: 'A student accepted your offer', Declined: 'A student declined your offer', Withdrawn: 'A student withdrew an application' };
    return notify(await recruiterOf(application.company, session), `${messages[to]}: ${vacancy.title}`,
      `/recruiter/applicants?vacancy=${vacancy._id}`, session);
  }
  const company = await Company.findById(application.company, 'name').session(session);
  const messages = {
    Shortlisted: `${company.name} shortlisted you`, Offered: `${company.name} sent you an offer`, Rejected: `${company.name} did not choose you`
  };
  // An interview has its own message with the time.
  if (messages[to]) await notify(application.student, `${messages[to]}: ${vacancy.title}`, '/student/applications', session);
}

/** Who has to know about each new status of an internship. */
async function internshipChanged(internship, to, session) {
  const student = (message, link = '/student/internship') => notify(internship.student, message, link, session);
  const faculty = (message, link) => notify(internship.facultySupervisor, message, link, session);
  switch (to) {
    case 'Awaiting supervisor': return student('Your placement was approved');
    case 'Awaiting agreement':
      await student('Your faculty supervisor was assigned. Upload your signed forms next', '/student/documents');
      return supervisorAssigned(internship, session);
    case 'Active': return student('Your internship has started. Upload a log every week', '/student/logs');
    case 'Documents due':
      await student('Your internship has ended. Submit your final documents', '/student/documents');
      return notify(await recruiterOf(internship.company, session), 'An internship has ended. Evaluate the intern', '/recruiter/interns', session);
    case 'Under evaluation':
      await notifyOfficers('An intern is ready for your marks', `/officer/marks/${internship._id}`, session);
      return faculty('An intern is ready for your marks', `/faculty/marks/${internship._id}`);
    case 'Passed': case 'Failed': return student('Your result is ready', '/student/result');
    case 'Rejected': return student('Your placement was not approved');
    case 'Cancelled':
      await student('Your internship was cancelled');
      return faculty('An internship you supervise was cancelled', `/faculty/interns/${internship._id}`);
  }
}

const supervisorAssigned = (internship, session = null) =>
  notify(internship.facultySupervisor, 'You have a new intern. Sign their agreement form', `/faculty/interns/${internship._id}`, session);

const FACULTY_LINK = /^\/faculty\/(?:interns|marks)\/(\w+)$/;

/** After a supervisor was replaced, their older messages about that intern are marked, and lead to their own list. */
async function withSupervisorState(user, notifications) {
  const idOf = (n) => FACULTY_LINK.exec(n.link)?.[1];
  const ids = notifications.map(idOf).filter(Boolean);
  if (!ids.length) return notifications;
  const own = (await Internship.distinct('_id', { _id: { $in: ids }, facultySupervisor: user._id })).map(String);
  return notifications.map((n) => (!idOf(n) || own.includes(idOf(n)) ? n : { ...n, link: '/faculty/interns', outdated: 'Changed' }));
}

async function listNotifications(user) {
  const [items, unread] = await Promise.all([
    Notification.find({ user: user._id }).sort({ createdAt: -1 }).limit(50),
    Notification.countDocuments({ user: user._id, read: false })
  ]);
  const shown = await withSupervisorState(user, await withInterviewState(user, items.map((n) => n.toObject())));
  return { unread, items: shown.map(({ _id, message, link, read, createdAt, outdated }) => ({ id: _id, message, link, read, createdAt, outdated })) };
}

async function markRead(user, id) {
  const updated = mongoose.isValidObjectId(id)
    ? await Notification.findOneAndUpdate({ _id: id, user: user._id }, { read: true }) : null;
  if (!updated) throw notFound('Notification not found');
  return listNotifications(user);
}

async function markAllRead(user) {
  await Notification.updateMany({ user: user._id, read: false }, { read: true });
  return listNotifications(user);
}

module.exports = { notify, notifyOfficers, recruiterOf, applicationChanged, internshipChanged, supervisorAssigned, listNotifications, markRead, markAllRead };
