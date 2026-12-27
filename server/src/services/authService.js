const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { env } = require('../config/env');
const { eligibility } = require('../config/constants');
const User = require('../models/User');
const EligibleStudent = require('../models/EligibleStudent');
const StudentProfile = require('../models/StudentProfile');
const FacultyProfile = require('../models/FacultyProfile');
const RecruiterProfile = require('../models/RecruiterProfile');
const Company = require('../models/Company');
const VerificationToken = require('../models/VerificationToken');
const { createToken, useToken, findToken } = require('./tokenService');
const { requireNotPersonal } = require('./passwordService');
const { sendVerification, sendPasswordReset } = require('./emailService');
const { saveFile, deleteFile } = require('./fileService');
const companyService = require('./companyService');
const { notifyOfficers } = require('./notificationService');
const { badRequest, unauthorized, forbidden, conflict } = require('./errors');

const hashPassword = (password) => bcrypt.hash(password, env.isTest ? 4 : 12);
// Compared when the email is unknown, so the reply takes the same time either way.
const dummyHash = hashPassword('no such account');

const emailTaken = () => conflict('EMAIL_EXISTS', 'This email already has an account', { email: 'Already registered' });

const alreadyRegistered = () => conflict('ALREADY_REGISTERED', 'This student already has an account');

async function sendVerificationLink(user) {
  return sendVerification(user.email, await createToken(user._id, 'verify-email'));
}

async function registerStudent({ registrationNo, email, password }) {
  const listed = await EligibleStudent.findOne({ registrationNo, email });
  if (!listed) {
    throw badRequest('NOT_ON_LIST',
      'This registration number and email do not match the student list. Contact the Internship Office if this is wrong');
  }
  const existing = listed.claimedBy && (await User.findById(listed.claimedBy));
  if (existing?.emailVerified) throw alreadyRegistered();
  if (listed.completedSemesters < eligibility.minSemesters || listed.cgpa < eligibility.minCgpa) {
    throw badRequest('NOT_ELIGIBLE',
      `You need at least ${eligibility.minSemesters} completed semesters and a CGPA of ${eligibility.minCgpa.toFixed(1)}`);
  }
  if (await User.exists({ email, _id: { $ne: existing?._id } })) throw emailTaken();
  requireNotPersonal(password, listed);

  const passwordHash = await hashPassword(password);
  if (existing) {
    // Nobody has confirmed this account, so it may have been made by someone else. The new sign-up
    // replaces its password, and the new link ends the old one.
    const user = await User.findOneAndUpdate({ _id: existing._id, emailVerified: false }, { email, passwordHash }, { returnDocument: 'after' });
    if (!user) throw alreadyRegistered();
    return { email, emailSent: await sendVerificationLink(user) };
  }
  const user = await mongoose.connection.transaction(async (session) => {
    const [created] = await User.create([{ email, passwordHash, role: 'student' }], { session });
    const claimed = await EligibleStudent.updateOne(
      { _id: listed._id, claimedBy: null }, { claimedBy: created._id }, { session });
    if (!claimed.modifiedCount) throw alreadyRegistered();
    await StudentProfile.create([{ user: created._id, registrationNo }], { session });
    return created;
  });
  return { email, emailSent: await sendVerificationLink(user) };
}

// A sign-up with a mistyped email can never be verified. Once its link has expired,
// remove it so that the company number and email can be used again.
async function removeExpiredRecruiterSignups(email, company) {
  const cutoff = new Date(Date.now() - env.emailTokenHours * 60 * 60 * 1000);
  const oldUser = await User.findOne({ email, role: 'recruiter', emailVerified: false });
  const oldCompany = await Company.findOne({ ...company, status: 'Email unverified' });
  const profiles = await RecruiterProfile.find({ $or: [{ user: oldUser?._id ?? null }, { company: oldCompany?._id ?? null }] })
    .populate('user').populate('company');

  for (const { _id, user, company: unverified } of profiles) {
    if (!user || user.emailVerified || unverified?.status !== 'Email unverified' || user.createdAt > cutoff) continue;
    // A link that was sent again may still be valid.
    if (await VerificationToken.exists({ user: user._id, usedAt: null, expiresAt: { $gt: new Date() } })) continue;
    await mongoose.connection.transaction(async (session) => {
      await RecruiterProfile.deleteOne({ _id }, { session });
      await Company.deleteOne({ _id: unverified._id }, { session });
      await User.deleteOne({ _id: user._id }, { session });
      await VerificationToken.deleteMany({ user: user._id }, { session });
    });
    await deleteFile(unverified.documentFile);
  }
}

async function registerRecruiter(data, file) {
  const { email, password, name, designation, phone, companyName, registrationType, website } = data;
  requireNotPersonal(password, { email, name });
  const registration = { registrationType, registrationNo: companyService.normaliseRegistrationNo(data.registrationNo) };

  await removeExpiredRecruiterSignups(email, registration);
  if (await User.exists({ email })) throw emailTaken();
  if (await Company.exists(registration)) throw companyService.duplicateCompany();

  const passwordHash = await hashPassword(password);
  const documentFile = await saveFile(file, { kind: 'company-document' });
  let user;
  try {
    user = await mongoose.connection.transaction(async (session) => {
      const [created] = await User.create([{ email, passwordHash, role: 'recruiter' }], { session });
      const [company] = await Company.create([{ name: companyName, ...registration, website, documentFile }], { session });
      await RecruiterProfile.create([{ user: created._id, company: company._id, name, designation, phone }], { session });
      return created;
    });
  } catch (err) {
    await deleteFile(documentFile);
    throw err;
  }
  return { email, emailSent: await sendVerificationLink(user) };
}

/** Marks the email as confirmed. A company can be reviewed from now on. */
async function confirmEmail(userId, session) {
  const user = await User.findByIdAndUpdate(userId, { emailVerified: true }, { session, returnDocument: 'after' });
  if (user.role !== 'recruiter') return;
  const profile = await RecruiterProfile.findOne({ user: userId }).session(session);
  const company = await Company.findById(profile.company).session(session);
  if (company.status === 'Email unverified') {
    await companyService.changeStatus(company, 'Pending review', { actor: 'system', by: userId, session });
    await notifyOfficers(`${company.name} signed up and waits for your review`, `/officer/companies/${company._id}`, session);
  }
}

/**
 * The link shows who owns the inbox, and the password shows who signed up. Both are needed:
 * mail scanners open links by themselves, and someone may have signed up with another person's email.
 */
async function verifyEmail({ token, password }) {
  const email = await mongoose.connection.transaction(async (session) => {
    const userId = await useToken(token, 'verify-email', session);
    const user = await User.findById(userId).select('+passwordHash').session(session);
    // An error here also gives the link back.
    if (!(await bcrypt.compare(password, user.passwordHash))) {
      throw badRequest('WRONG_PASSWORD', 'This is not the password of this account', { password: 'Enter the password you chose at sign up' });
    }
    await confirmEmail(userId, session);
    return user.email;
  });
  return login({ email, password });
}

/** What a page needs to know about its link before showing a form. */
async function checkLink({ token, purpose }) {
  const link = await findToken(token, purpose);
  const user = link && (await User.findById(link.user));
  if (!user) return { status: 'unknown' };
  if (purpose !== 'reset-password' && user.emailVerified) return { status: 'done' };
  return { status: link.open ? 'open' : 'expired', email: user.email };
}

/** An old link brings a new one, but only to the address of its own account. */
async function resendFromLink(token) {
  const link = await findToken(token, 'verify-email');
  const user = link && (await User.findOne({ _id: link.user, emailVerified: false }));
  if (!user) throw badRequest('INVALID_TOKEN', 'This link cannot be renewed. Please sign in');
  return { email: user.email, emailSent: await sendVerificationLink(user) };
}

// Says nothing about whether the email exists.
async function resendVerification(email) {
  const user = await User.findOne({ email, emailVerified: false, active: true }).select('+passwordHash');
  // An invited person has no password yet and needs a new invitation instead.
  if (user?.passwordHash) await sendVerificationLink(user);
}

async function requestPasswordReset(email) {
  const user = await User.findOne({ email, active: true }).select('+passwordHash');
  if (!user?.passwordHash) return; // Unknown, or invited and not set up yet.
  await sendPasswordReset(user.email, await createToken(user._id, 'reset-password'));
}

async function resetPassword({ token, password }) {
  const passwordHash = await hashPassword(password);
  return mongoose.connection.transaction(async (session) => {
    const userId = await useToken(token, 'reset-password', session);
    // A refusal here also gives the link back.
    const user = await User.findById(userId).select('+passwordHash').session(session);
    requireNotPersonal(password, { email: user.email, name: (await describeUser(user)).name });
    if (user.passwordHash && (await bcrypt.compare(password, user.passwordHash))) {
      throw badRequest('INVALID_INPUT', 'Please check the highlighted fields', { password: 'This is your current password. Choose a new one' });
    }
    await User.updateOne({ _id: userId }, { passwordHash, passwordChangedAt: Math.floor(Date.now() / 1000) }, { session });
    await confirmEmail(userId, session); // The link reached this inbox, so the email is verified too.
    return { changed: true };
  });
}

async function acceptInvite({ token, password, designation, expertise, maxInterns, phone }) {
  const passwordHash = await hashPassword(password);
  return mongoose.connection.transaction(async (session) => {
    const userId = await useToken(token, 'invitation', session);
    // The link reached this inbox, so the email is verified too.
    const user = await User.findByIdAndUpdate(userId, { passwordHash, emailVerified: true },
      { session, returnDocument: 'after' });
    const { name } = await describeUser(user);
    requireNotPersonal(password, { email: user.email, name });
    // The two kinds of invited people fill in different fields. An error here also gives the link back.
    const required = user.role === 'faculty'
      ? { expertise: [expertise, 'Add at least one area of expertise'], maxInterns: [maxInterns, 'Enter a number from 1 to 50'] }
      : { phone: [phone, 'Enter your phone number'] };
    const missing = Object.entries(required).filter(([, [value]]) => !value).map(([field, [, message]]) => [field, message]);
    if (missing.length) throw badRequest('INVALID_INPUT', 'Please check the highlighted fields', Object.fromEntries(missing));
    if (user.role === 'faculty') {
      await FacultyProfile.updateOne({ user: userId }, { designation, expertise, maxInterns }, { session, runValidators: true });
    } else {
      await RecruiterProfile.updateOne({ user: userId }, { designation, phone }, { session });
    }
    await notifyOfficers(`${name} accepted your invitation`, '/officer/invitations', session);
    return { email: user.email };
  });
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const matches = await bcrypt.compare(password, user?.passwordHash || (await dummyHash));
  if (!user?.passwordHash || !matches) throw unauthorized('The email or password is wrong', 'WRONG_LOGIN');
  if (!user.emailVerified) throw forbidden('Please confirm your email first', 'EMAIL_NOT_VERIFIED');
  if (!user.active) throw forbidden('This account is not active', 'ACCOUNT_INACTIVE');
  const token = jwt.sign({ role: user.role }, env.jwtSecret, { subject: String(user._id), expiresIn: env.jwtExpiresIn });
  return { token, user: await describeUser(user) };
}

async function describeUser(user) {
  const view = { id: user._id, email: user.email, role: user.role, name: 'Internship Office' };
  if (user.role === 'student') {
    const listed = await EligibleStudent.findOne({ claimedBy: user._id });
    view.name = listed?.name || user.email;
    view.registrationNo = listed?.registrationNo;
  } else if (user.role === 'faculty') {
    view.name = (await FacultyProfile.findOne({ user: user._id }))?.name || user.email;
  } else if (user.role === 'recruiter') {
    const profile = await RecruiterProfile.findOne({ user: user._id }).populate('company', 'name status');
    view.name = profile?.name || user.email;
    view.company = profile?.company && { id: profile.company._id, name: profile.company.name, status: profile.company.status };
  }
  return view;
}

module.exports = {
  hashPassword, registerStudent, registerRecruiter, verifyEmail, checkLink, resendFromLink, resendVerification, requestPasswordReset, resetPassword, acceptInvite, login, describeUser
};
