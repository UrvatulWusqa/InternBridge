const { Schema, model } = require('mongoose');
const { CATEGORIES, INTERNSHIP_MODES } = require('../config/constants');
const transitions = require('../config/transitions');

const vacancySchema = new Schema(
  {
    company: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    title: { type: String, required: true, trim: true },
    category: { type: String, enum: CATEGORIES },
    description: String,
    requiredSkills: [String],
    mode: { type: String, enum: INTERNSHIP_MODES },
    seats: { type: Number, min: 1, default: 1 },
    filledSeats: { type: Number, min: 0, default: 0 },
    deadline: String, // the last day to apply, as "YYYY-MM-DD"
    // "Open" is what the company chose. A full or expired vacancy is worked out when it is read,
    // so it opens again by itself when a seat is freed.
    status: { type: String, enum: Object.keys(transitions.vacancy), default: 'Draft' }
  },
  { timestamps: true }
);

module.exports = model('Vacancy', vacancySchema);
