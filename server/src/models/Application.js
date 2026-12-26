const { Schema, model } = require('mongoose');
const transitions = require('../config/transitions');
const statusHistory = require('./statusHistory');
const placementFields = require('./placementFields');

const applicationSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    vacancy: { type: Schema.Types.ObjectId, ref: 'Vacancy', required: true },
    company: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    status: { type: String, enum: Object.keys(transitions.application), default: 'Applied' },
    statusHistory: [statusHistory],
    offer: { type: new Schema(placementFields, { _id: false }), default: undefined }
  },
  { timestamps: true }
);

// A student can apply once to each vacancy, even with two clicks at the same moment.
applicationSchema.index({ student: 1, vacancy: 1 }, { unique: true });

module.exports = model('Application', applicationSchema);
