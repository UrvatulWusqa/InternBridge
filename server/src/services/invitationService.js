const mongoose = require('mongoose');
const User = require('../models/User');
const FacultyProfile = require('../models/FacultyProfile');
const { createToken } = require('./tokenService');
const { sendInvitation } = require('./emailService');
const { conflict } = require('./errors');

async function inviteFaculty({ email, name }) {
  let user = await User.findOne({ email });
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
  const profiles = await FacultyProfile.find().sort({ createdAt: -1 }).populate('user', 'email emailVerified');
  return profiles.map((p) => ({
    name: p.name,
    email: p.user.email,
    designation: p.designation,
    status: p.user.emailVerified ? 'Accepted' : 'Invited',
    invitedAt: p.createdAt
  }));
}

module.exports = { inviteFaculty, listInvitations };
