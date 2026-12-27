const { Schema, model } = require('mongoose');
const review = require('./review');

const weeklyLogSchema = new Schema(
  {
    internship: { type: Schema.Types.ObjectId, ref: 'Internship', required: true },
    week: { type: Number, required: true },
    file: { type: Schema.Types.ObjectId, required: true },
    status: { type: String, enum: ['Submitted'], required: true },
    submittedAt: Date, // The first submission decides whether the log is late.
    siteReview: review,
    facultyReview: review,
    counts: Boolean // For late work only. The officer decides.
  },
  { timestamps: true }
);
weeklyLogSchema.index({ internship: 1, week: 1 }, { unique: true });

module.exports = model('WeeklyLog', weeklyLogSchema, 'weeklyLogs');
