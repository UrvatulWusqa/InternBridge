const { Schema, model } = require('mongoose');

const recruiterProfileSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    // Unique, because each company has one account.
    company: { type: Schema.Types.ObjectId, ref: 'Company', required: true, unique: true },
    name: { type: String, required: true, trim: true },
    designation: String,
    phone: String
  },
  { timestamps: true }
);

module.exports = model('RecruiterProfile', recruiterProfileSchema, 'recruiterProfiles');
