const { Schema, model } = require('mongoose');

const interviewSchema = new Schema(
  {
    application: { type: Schema.Types.ObjectId, ref: 'Application', required: true, index: true },
    // Copied from the application, so a clash is found with one query.
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    company: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    mode: { type: String, enum: ['Video call', 'In person'], required: true },
    locationOrLink: { type: String, required: true },
    status: { type: String, enum: ['Scheduled', 'Cancelled'], default: 'Scheduled' }
  },
  { timestamps: true }
);

module.exports = model('Interview', interviewSchema);
