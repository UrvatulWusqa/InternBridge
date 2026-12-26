const { Schema, model } = require('mongoose');
const { REGISTRATION_TYPES } = require('../config/constants');
const transitions = require('../config/transitions');
const statusHistory = require('./statusHistory');
const placementFields = require('./placementFields');

const internshipSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    source: { type: String, enum: ['Platform', 'Self-arranged'], required: true },
    // Empty for a self-arranged request until the officer approves it.
    company: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
    application: { type: Schema.Types.ObjectId, ref: 'Application' },
    vacancy: { type: Schema.Types.ObjectId, ref: 'Vacancy' },
    // What the student wrote about a self-arranged host.
    host: {
      companyName: String,
      website: String,
      registrationType: { type: String, enum: REGISTRATION_TYPES },
      registrationNo: String,
      contactName: String,
      contactEmail: String
    },
    role: { type: String, required: true },
    description: String,
    ...placementFields,
    facultySupervisor: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    isSummer: { type: Boolean, default: false },
    consentReceived: { type: Boolean, default: false },
    registrationReceived: { type: Boolean, default: false },
    status: { type: String, enum: Object.keys(transitions.internship), default: 'Pending approval' },
    statusHistory: [statusHistory]
  },
  { timestamps: true }
);

// The database itself refuses a second internship in progress for the same student.
internshipSchema.index(
  { student: 1 },
  { name: 'one_in_progress', unique: true, partialFilterExpression: { status: { $in: transitions.IN_PROGRESS } } }
);

module.exports = model('Internship', internshipSchema);
