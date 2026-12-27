const mongoose = require('mongoose');
const Company = require('../models/Company');
const RecruiterProfile = require('../models/RecruiterProfile');
const { FREE_EMAIL_DOMAINS, COMPANY_CHECKS } = require('../config/constants');
const { checkTransition } = require('./statusService');
const { saveFile, deleteFile } = require('./fileService');
const { sendCompanyDecision } = require('./emailService');
const { notify, notifyOfficers } = require('./notificationService');
const { readRequest, describeItem, requireUnlocked, saveReply } = require('./companyRequestService');
const { badRequest, conflict, notFound } = require('./errors');

// "1234567-8" and "1234567 8" are the same number.
const normaliseRegistrationNo = (value) => value.toUpperCase().replace(/[^A-Z0-9]/g, '');

const usesFreeEmail = (email) => FREE_EMAIL_DOMAINS.includes(email.split('@')[1]);

// The only place that changes a company's status.
async function changeStatus(company, to, { actor, by, comment, items, checks, set = {}, session }) {
  const from = company.status;
  checkTransition('company', from, to, actor);
  const updated = await Company.findOneAndUpdate(
    // Matching the old status stops two people from changing it at the same time.
    { _id: company._id, status: from },
    { $set: { ...set, status: to }, $push: { reviewHistory: { from, to, by, comment, items, checks, at: new Date() } } },
    { returnDocument: 'after', session, runValidators: true }
  );
  if (!updated) throw conflict('INVALID_STATUS', 'This company was just changed. Please reload the page');
  return updated;
}

function toView(company, profile, user) {
  const contact = profile && {
    name: profile.name,
    designation: profile.designation,
    phone: profile.phone,
    email: profile.user?.email,
    freeEmail: profile.user ? usesFreeEmail(profile.user.email) : false
  };
  const view = { ...company.toObject(), contact };
  // The checklist is the officer's own record, so the company does not receive it.
  if (user.role !== 'officer') view.reviewHistory = view.reviewHistory.map(({ checks, ...entry }) => entry);
  return view;
}

const findContact = (companyId) => RecruiterProfile.findOne({ company: companyId }).populate('user', 'email');

// Officers may see every company; a recruiter only their own.
async function findForUser(user, id) {
  const company = mongoose.isValidObjectId(id) ? await Company.findById(id) : null;
  const profile = company && (await findContact(company._id));
  const allowed = company && (user.role === 'officer' || profile?.user?._id.equals(user._id));
  if (!allowed) throw notFound('Company not found');
  return { company, profile };
}

async function listCompanies(user, status) {
  const filter = {};
  if (status) filter.status = status;
  if (user.role !== 'officer') {
    const own = await RecruiterProfile.findOne({ user: user._id });
    filter._id = own?.company ?? null;
  }
  const companies = await Company.find(filter).sort({ createdAt: -1 });
  const profiles = await RecruiterProfile.find({ company: { $in: companies.map((c) => c._id) } }).populate('user', 'email');
  const byCompany = new Map(profiles.map((p) => [String(p.company), p]));
  return companies.map((c) => toView(c, byCompany.get(String(c._id)), user));
}

async function getCompany(user, id) {
  const { company, profile } = await findForUser(user, id);
  return toView(company, profile, user);
}

async function updateCompany(user, id, { name, registrationType, registrationNo, website, reply }, file) {
  const { company, profile } = await findForUser(user, id);
  requireUnlocked(company);

  let set = { website: website || '' };
  if (company.status === 'Pending review' || company.status === 'More info needed') {
    set = { ...set, name, registrationType, registrationNo: normaliseRegistrationNo(registrationNo) };
  } else if (company.status === 'Approved') {
    // These details were checked by the officer, so they cannot change after approval.
    const changed = name !== company.name || registrationType !== company.registrationType ||
      normaliseRegistrationNo(registrationNo) !== company.registrationNo || file;
    if (changed) throw conflict('LOCKED', 'Only the website can change after approval');
  } else {
    throw conflict('LOCKED', `Details cannot change while the company is "${company.status}"`);
  }

  const oldFile = company.documentFile;
  if (file) set.documentFile = await saveFile(file, { kind: 'company-document' });
  let updated;
  try {
    if (company.status === 'More info needed') {
      updated = await changeStatus(company, 'Pending review', { actor: 'recruiter', by: user._id, comment: reply, set });
    } else {
      updated = await Company.findOneAndUpdate({ _id: company._id, status: company.status }, { $set: set },
        { returnDocument: 'after', runValidators: true });
      if (!updated) throw conflict('INVALID_STATUS', 'This company was just reviewed. Please reload the page');
    }
  } catch (err) {
    if (file) await deleteFile(set.documentFile);
    if (err.code === 11000) throw duplicateCompany();
    throw err;
  }
  if (file) await deleteFile(oldFile);
  if (company.status === 'More info needed') await tellOfficers(updated);
  return toView(updated, profile, user);
}

const tellOfficers = (company) =>
  notifyOfficers(`${company.name} answered your request for more information`, `/officer/companies/${company._id}`);

/** The answer to a request with items. The company goes back to "Pending review". */
async function replyToRequest(user, id, { registrationNo, ...body }, files) {
  const { company, profile } = await findForUser(user, id);
  if (registrationNo) body.registrationNo = normaliseRegistrationNo(registrationNo);
  try {
    const updated = await saveReply(user, company, profile, body, files, changeStatus);
    await tellOfficers(updated);
    return toView(updated, await findContact(updated._id), user);
  } catch (err) {
    if (err.code === 11000) throw duplicateCompany();
    throw err;
  }
}

async function reviewCompany(officer, id, { status, comment, items, checks: ticked = [], confirmPermanent }) {
  const { company, profile } = await findForUser(officer, id);
  checkTransition('company', company.status, status, 'officer');
  const asked = status === 'More info needed' ? readRequest(items) : undefined;
  if (!asked && status !== 'Approved' && !comment) {
    throw badRequest('INVALID_INPUT', 'Please give a reason', { comment: 'Please give a reason' });
  }
  if (status === 'Rejected' && confirmPermanent !== true) {
    throw badRequest('CONFIRM_REJECTION',
      'Rejection is permanent. For a mistake that can be fixed, choose "More info needed"',
      { confirmPermanent: 'Please confirm the permanent rejection' });
  }
  // The checks that were not ticked are saved too, so that they stay visible after the approval.
  const checks = company.status === 'Pending review' && status === 'Approved'
    ? COMPANY_CHECKS.map((label) => ({ label, done: ticked.includes(label) }))
    : undefined;
  const updated = await changeStatus(company, status, { actor: 'officer', by: officer._id, comment, items: asked, checks });
  const list = asked?.map(describeItem);
  if (asked) await notify(profile?.user?._id, `The Internship Office needs more information. ${list.join('; ')}`, '/recruiter/company');
  const emailSent = profile?.user
    ? await sendCompanyDecision(profile.user.email, company.name, status, comment, list)
    : false;
  return { ...toView(updated, profile, officer), emailSent };
}

const duplicateCompany = () =>
  conflict('COMPANY_EXISTS', 'A company with this registration number already has an account',
    { registrationNo: 'This number is already registered' });

module.exports = {
  normaliseRegistrationNo, changeStatus, listCompanies, getCompany, updateCompany, replyToRequest, reviewCompany, duplicateCompany
};
