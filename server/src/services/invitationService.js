const mongoose = require('mongoose');
const User = require('../models/User');
const FacultyProfile = require('../models/FacultyProfile');
const RecruiterProfile = require('../models/RecruiterProfile');
const { createToken } = require('./tokenService');
const { sendInvitation } = require('./emailService');
const { conflict } = require('./errors');

async function inviteFaculty({ email, name }) {
  let user = await User.findOne({ email });
  const contact = user && (await RecruiterProfile.findOne({ user: user._id, invited: true }).populate('company', 'name'));
  if (contact && !user.emailVerified) {
    // The contact of a self-arranged host only needs a new link.
    const token = await createToken(user._id, 'invitation');
    return { email, name: contact.name, emailSent: await sendInvitation(email, contact.name, token, contact.company.name) };
  }
  if (user && (user.role !== 'faculty' || user.emailVerified)) {
    throw conflict('EMAIL_EXISTS', 'This email already has an account', { email: 'Already registered' });
  }
  if (user) {
    // Not accepted yet: send a new link, which replaces the old one.
    await FacultyProfile.updateOne({ user: user._id }, { name });
  } else {
    user = await mongoose.connection.transaction(async (session) => {
      const [created] = await User.create([{ email, role: 'faculty' }], { session });
      await FacultyProfile.create([{ user: created._id, name }], { session });
      return created;
    });
  }
  const token = await createToken(user._id, 'invitation');
  return { email, name, emailSent: await sendInvitation(email, name, token) };
}

async function listInvitations() {
  const [faculty, contacts] = await Promise.all([
    FacultyProfile.find().populate('user', 'email emailVerified'),
    RecruiterProfile.find({ invited: true }).populate('user', 'email emailVerified').populate('company', 'name')
  ]);
  const people = [...faculty, ...contacts].sort((a, b) => b.createdAt - a.createdAt);
  return people.map((p) => ({
    name: p.name,
    role: p.company ? 'Company' : 'Faculty',
    companyName: p.company?.name,
    email: p.user.email,
    designation: p.designation,
    status: p.user.emailVerified ? 'Accepted' : 'Invited',
    invitedAt: p.createdAt
  }));
}

module.exports = { inviteFaculty, listInvitations };
