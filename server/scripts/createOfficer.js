// Creates the first placement officer. Safe to run again: it never changes an existing account.
const mongoose = require('mongoose');
const { env } = require('../src/config/env');
const { connectDatabase } = require('../src/config/database');
const User = require('../src/models/User');
const { passwordProblem } = require('../src/services/passwordService');
const { hashPassword } = require('../src/services/authService');

async function createOfficer() {
  const email = (process.env.FIRST_OFFICER_EMAIL || '').trim().toLowerCase();
  const password = process.env.FIRST_OFFICER_PASSWORD || '';
  if (!env.mongoUri) throw new Error('MONGODB_URI is missing');
  if (!email.includes('@')) throw new Error('FIRST_OFFICER_EMAIL is missing');
  const problem = passwordProblem(password);
  if (problem) throw new Error(`FIRST_OFFICER_PASSWORD is not strong enough: ${problem}`);

  await connectDatabase(env.mongoUri);
  console.log(`Database: ${mongoose.connection.name}`);
  if (await User.exists({ role: 'officer' })) {
    console.log('An officer account already exists. Nothing was changed.');
    return;
  }
  await User.create({ email, passwordHash: await hashPassword(password), role: 'officer', emailVerified: true });
  console.log('The officer account was created.');
}

createOfficer()
  .catch((err) => {
    console.error('Failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
