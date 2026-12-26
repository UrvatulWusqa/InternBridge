// Creates the first placement officer. Safe to run again: it never changes an existing account.
const mongoose = require('mongoose');
const { env } = require('../src/config/env');
const { connectDatabase } = require('../src/config/database');
const User = require('../src/models/User');
const { hashPassword } = require('../src/services/authService');

async function createOfficer() {
  const email = (process.env.FIRST_OFFICER_EMAIL || '').trim().toLowerCase();
  const password = process.env.FIRST_OFFICER_PASSWORD || '';
  if (!env.mongoUri) throw new Error('MONGODB_URI is missing');
  if (!email.includes('@')) throw new Error('FIRST_OFFICER_EMAIL is missing');
  if (password.length < 8 || Buffer.byteLength(password) > 72) {
    throw new Error('FIRST_OFFICER_PASSWORD needs 8 to 72 characters');
  }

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
