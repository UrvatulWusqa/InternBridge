const { Schema, model } = require('mongoose');
const { REGISTRATION_TYPES } = require('../config/constants');
const transitions = require('../config/transitions');

// One requested item. The reply of the company repeats it with the answer, and the value or file that it replaced.
const itemSchema = new Schema(
  { key: String, label: String, detail: String, note: String, answer: String, old: String, file: Schema.Types.ObjectId, oldFile: Schema.Types.ObjectId },
  { _id: false }
);

// One line of the officer's checklist. The text is kept, so an old approval stays correct if the list changes.
const checkSchema = new Schema({ label: String, done: Boolean }, { _id: false });

const reviewSchema = new Schema(
  {
    from: String,
    to: String,
    by: { type: Schema.Types.ObjectId, ref: 'User' },
    comment: String,
    items: { type: [itemSchema], default: undefined },
    checks: { type: [checkSchema], default: undefined }, // Only for an approval after a review.
    at: { type: Date, default: Date.now }
  },
  { _id: false }
);

const companySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    registrationType: { type: String, enum: REGISTRATION_TYPES },
    registrationNo: { type: String, trim: true },
    website: String,
    documentFile: Schema.Types.ObjectId,
    status: { type: String, enum: Object.keys(transitions.company), default: 'Email unverified' },
    demo: Boolean, // Made by scripts/seedDemo.js, which may replace it.
    reviewHistory: [reviewSchema],
    interviewChanges: { type: Number, select: false } // Grows with every interview. See lockCalendars in interviewService.
  },
  { timestamps: true }
);

// Partial, because a self-arranged company may not have its number yet.
companySchema.index(
  { registrationType: 1, registrationNo: 1 },
  { unique: true, partialFilterExpression: { registrationNo: { $type: 'string' } } }
);

module.exports = model('Company', companySchema);
