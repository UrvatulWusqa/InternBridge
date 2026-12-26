const mongoose = require('mongoose');
const Vacancy = require('../models/Vacancy');
const Company = require('../models/Company');
const Application = require('../models/Application');
const { checkTransition } = require('./statusService');
const { companyOf } = require('./peopleService');
const { uniqueSkills } = require('./profileService');
const { matchSkills } = require('./matchService');
const StudentProfile = require('../models/StudentProfile');
const { today } = require('./dateService');
const { badRequest, conflict, notFound } = require('./errors');

const isFull = (vacancy) => vacancy.filledSeats >= vacancy.seats;
const acceptsApplications = (vacancy) => vacancy.status === 'Open' && !isFull(vacancy) && vacancy.deadline >= today();

/** The status in words. A full or expired vacancy counts as closed. */
function shownStatus(vacancy) {
  if (vacancy.status !== 'Open') return vacancy.status;
  if (isFull(vacancy)) return 'Closed, full';
  return vacancy.deadline < today() ? 'Closed, deadline passed' : 'Open';
}

const toView = (vacancy, extra = {}) => ({ ...vacancy.toObject(), shownStatus: shownStatus(vacancy), ...extra });

async function requireApprovedCompany(companyId, session = null) {
  const company = await Company.findById(companyId).session(session);
  if (company?.status !== 'Approved') {
    throw conflict('COMPANY_NOT_APPROVED', 'Your company must be approved by the Internship Office first');
  }
  return company;
}

const skillsOf = async (user) => (await StudentProfile.findOne({ user: user._id }))?.skills;

async function listForStudent(user, { search, mode, sort }) {
  const companies = await Company.find({ status: 'Approved' }, 'name website');
  const names = new Map(companies.map((c) => [String(c._id), c.name]));
  const filter = {
    company: { $in: companies.map((c) => c._id) }, status: 'Open', deadline: { $gte: today() },
    $expr: { $lt: ['$filledSeats', '$seats'] }
  };
  if (mode) filter.mode = mode;
  let vacancies = await Vacancy.find(filter).sort(sort === 'newest' ? { createdAt: -1 } : { deadline: 1, createdAt: -1 });
  if (search) {
    const words = search.toLowerCase();
    vacancies = vacancies.filter((v) =>
      [v.title, v.category, names.get(String(v.company)), ...v.requiredSkills].join(' ').toLowerCase().includes(words));
  }
  const applied = new Set((await Application.find({ student: user._id }, 'vacancy')).map((a) => String(a.vacancy)));
  const skills = await skillsOf(user);
  const views = vacancies.map((v) => toView(v, {
    companyName: names.get(String(v.company)), applied: applied.has(String(v._id)), match: matchSkills(skills, v.requiredSkills)
  }));
  // Sorting keeps the order of equal scores, so those stay sorted by deadline.
  return sort === 'match' ? views.sort((a, b) => (b.match?.score ?? -1) - (a.match?.score ?? -1)) : views;
}

async function listForRecruiter(user) {
  const vacancies = await Vacancy.find({ company: await companyOf(user) }).sort({ createdAt: -1 });
  const counts = await Application.aggregate([
    { $match: { vacancy: { $in: vacancies.map((v) => v._id) } } },
    { $group: { _id: '$vacancy', count: { $sum: 1 } } }
  ]);
  const byVacancy = new Map(counts.map((c) => [String(c._id), c.count]));
  return vacancies.map((v) => toView(v, { applicants: byVacancy.get(String(v._id)) ?? 0 }));
}

const listVacancies = (user, query) => (user.role === 'student' ? listForStudent(user, query) : listForRecruiter(user));

async function findOwn(user, id) {
  const vacancy = mongoose.isValidObjectId(id) ? await Vacancy.findOne({ _id: id, company: await companyOf(user) }) : null;
  if (!vacancy) throw notFound('Vacancy not found');
  return vacancy;
}

async function getVacancy(user, id) {
  if (user.role === 'recruiter') {
    const vacancy = await findOwn(user, id);
    return toView(vacancy, { applicants: await Application.countDocuments({ vacancy: vacancy._id }) });
  }
  const vacancy = mongoose.isValidObjectId(id) ? await Vacancy.findById(id).populate('company', 'name website status') : null;
  const application = vacancy && (await Application.findOne({ student: user._id, vacancy: vacancy._id }));
  const visible = vacancy && acceptsApplications(vacancy) && vacancy.company.status === 'Approved';
  // Someone who applied can still open a vacancy that has closed.
  if (!visible && !application) throw notFound('Vacancy not found');
  const { name, website, _id } = vacancy.company;
  return toView(vacancy, {
    company: _id, companyName: name, companyWebsite: website, applied: Boolean(application), canApply: Boolean(visible && !application),
    match: matchSkills(await skillsOf(user), vacancy.requiredSkills)
  });
}

/** An empty field of a draft is stored as null. */
const clean = (data) => Object.fromEntries(Object.entries(data).map(([field, value]) => [field, value === '' ? null : value]));

function checkPosting(data) {
  if (data.status !== 'Open') return;
  if (data.technicalWork !== true) {
    throw badRequest('INVALID_INPUT', 'Only technical work is allowed', { technicalWork: 'Confirm that this is technical work' });
  }
}

const checkDeadline = (deadline) => {
  if (deadline < today()) throw badRequest('INVALID_INPUT', 'Check the deadline', { deadline: 'Choose today or a later date' });
};

async function createVacancy(user, { technicalWork, ...data }) {
  const company = await requireApprovedCompany(await companyOf(user));
  if (data.status === 'Closed') throw conflict('INVALID_STATUS', 'A new vacancy can only be a draft or open');
  checkPosting({ ...data, technicalWork });
  if (data.deadline) checkDeadline(data.deadline);
  return toView(await Vacancy.create({
    ...clean(data), seats: data.seats || 1, requiredSkills: uniqueSkills(data.requiredSkills ?? []), company: company._id
  }));
}

async function updateVacancy(user, id, { technicalWork, ...data }) {
  const vacancy = await findOwn(user, id);
  await requireApprovedCompany(vacancy.company);
  if (data.status !== vacancy.status) checkTransition('vacancy', vacancy.status, data.status, 'recruiter');
  if (vacancy.status === 'Draft') checkPosting({ ...data, technicalWork });
  if (data.deadline && data.deadline !== vacancy.deadline) checkDeadline(data.deadline);
  data = { ...clean(data), seats: data.seats || 1, requiredSkills: uniqueSkills(data.requiredSkills ?? []) };

  // Students applied to these details, so they cannot change afterwards.
  if (await Application.exists({ vacancy: vacancy._id })) {
    const changed = ['title', 'category', 'mode'].some((field) => data[field] !== vacancy[field]) ||
      data.requiredSkills.join('\n') !== vacancy.requiredSkills.join('\n');
    if (changed) throw conflict('LOCKED', 'Students have applied, so only the description, deadline and seats can change');
  }

  const updated = await Vacancy.findOneAndUpdate(
    // The second check happens in the database, in case a student accepts an offer at this moment.
    { _id: vacancy._id, filledSeats: { $lte: data.seats } }, { $set: data }, { returnDocument: 'after', runValidators: true });
  if (!updated) {
    const message = `${vacancy.filledSeats} ${vacancy.filledSeats === 1 ? 'seat is' : 'seats are'} already filled`;
    throw conflict('SEATS_FILLED', 'Seats cannot go below the number already filled', { seats: message });
  }
  return toView(updated);
}

async function deleteVacancy(user, id) {
  const vacancy = await findOwn(user, id);
  if (vacancy.status !== 'Draft') throw conflict('LOCKED', 'Only a draft can be deleted. Close the vacancy instead');
  await Vacancy.deleteOne({ _id: vacancy._id, status: 'Draft' });
}

module.exports = {
  listVacancies, getVacancy, createVacancy, updateVacancy, deleteVacancy, acceptsApplications, isFull, shownStatus, requireApprovedCompany
};
