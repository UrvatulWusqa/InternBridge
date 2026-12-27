const { Schema, model } = require('mongoose');
const { REGISTRATION_TYPES } = require('../config/constants');
const transitions = require('../config/transitions');
const statusHistory = require('./statusHistory');
const placementFields = require('./placementFields');

// A form that the student filled in, signed and uploaded as a PDF, and the decision of the officer.
const form = new Schema({
  file: Schema.Types.ObjectId,
  at: Date,
  review: {
    type: new Schema({ by: { type: Schema.Types.ObjectId, ref: 'User' }, decision: { type: String, enum: ['Approved', 'Disapproved'] }, comment: String, at: Date }, { _id: false })
  }
}, { _id: false });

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
    // Both must be approved before the internship can start.
    forms: { agreement: form, registration: form },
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
