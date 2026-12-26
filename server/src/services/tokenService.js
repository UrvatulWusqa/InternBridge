const crypto = require('crypto');
const { env } = require('../config/env');
const VerificationToken = require('../models/VerificationToken');
const { badRequest } = require('./errors');

const hash = (token) => crypto.createHash('sha256').update(token).digest('hex');

// Returns the original token for the email link. Only its hash is stored.
async function createToken(userId, purpose) {
  const token = crypto.randomBytes(32).toString('hex');
  // A new link replaces any older one.
  await VerificationToken.updateMany({ user: userId, purpose, usedAt: null }, { usedAt: new Date() });
  await VerificationToken.create({
    user: userId,
    purpose,
    tokenHash: hash(token),
    expiresAt: new Date(Date.now() + env.emailTokenHours * 60 * 60 * 1000)
  });
  return token;
}

// Finds and marks the token in one step, so two requests cannot both use it.
async function useToken(token, purpose, session) {
  const record = await VerificationToken.findOneAndUpdate(
    { tokenHash: hash(token), purpose, usedAt: null, expiresAt: { $gt: new Date() } },
    { usedAt: new Date() },
    { session }
  );
  if (!record) throw badRequest('INVALID_TOKEN', 'This link has expired or was already used');
  return record.user;
}

/** Looks at a link without using it, so that opening a page never changes anything. */
async function findToken(token, purpose) {
  const record = await VerificationToken.findOne({ tokenHash: hash(token), purpose });
  return record && { user: record.user, open: !record.usedAt && record.expiresAt > new Date() };
}

module.exports = { createToken, useToken, findToken };
