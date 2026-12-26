const { Schema, model } = require('mongoose');
const { ROLES } = require('../config/constants');

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Empty until an invited person sets a password.
    passwordHash: { type: String, select: false },
    role: { type: String, enum: ROLES, required: true },
    // Logins from before the last password reset stop working. In seconds, like the time in a JWT.
    passwordChangedAt: { type: Number, default: 0 },
    demo: Boolean, // Made by scripts/seedDemo.js, which may replace it.
    emailVerified: { type: Boolean, default: false },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
);

module.exports = model('User', userSchema);
