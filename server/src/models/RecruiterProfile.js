const { Schema, model } = require('mongoose');

const recruiterProfileSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    // Unique, because each company has one account.
    company: { type: Schema.Types.ObjectId, ref: 'Company', required: true, unique: true },
    name: { type: String, required: true, trim: true },
    designation: String,
    phone: String,
    // The contact of a self-arranged host, who was invited by the officer instead of signing up.
    invited: Boolean
  },
  { timestamps: true }
);

module.exports = model('RecruiterProfile', recruiterProfileSchema, 'recruiterProfiles');
