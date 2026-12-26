const { Schema, model } = require('mongoose');
const { TOKEN_PURPOSES } = require('../config/constants');

const verificationTokenSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    purpose: { type: String, enum: TOKEN_PURPOSES, required: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

module.exports = model('VerificationToken', verificationTokenSchema, 'verificationTokens');
