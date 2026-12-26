const { Schema, model } = require('mongoose');
const { ROLES } = require('../config/constants');

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Empty until an invited person sets a password.
    passwordHash: { type: String, select: false },
    role: { type: String, enum: ROLES, required: true },
    emailVerified: { type: Boolean, default: false },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
);

module.exports = model('User', userSchema);
