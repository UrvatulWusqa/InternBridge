const { Schema, model } = require('mongoose');
const { REGISTRATION_TYPES } = require('../config/constants');
const transitions = require('../config/transitions');
const statusHistory = require('./statusHistory');
const placementFields = require('./placementFields');

// Who accepted the agreement, and when. This replaces a signature.
const acceptance = new Schema({ by: { type: Schema.Types.ObjectId, ref: 'User' }, name: String, at: Date }, { _id: false });

// A PDF copy of a form that the student uploaded.
const formCopy = new Schema({ file: Schema.Types.ObjectId, at: Date }, { _id: false });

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
    agreement: {
      student: acceptance,
      faculty: acceptance,
      officer: acceptance,
      // The student's declaration for a summer internship.
      notEnrolled: Boolean
    },
    forms: { agreement: formCopy, registration: formCopy },
    consentReceived: { type: Boolean, default: false },
    registrationReceived: { type: Boolean, default: false },
    // Set once, when all three evaluations are in.
    result: { company: Number, faculty: Number, office: Number, total: Number },
    remindedOn: String, // The last day the company was reminded to evaluate.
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
