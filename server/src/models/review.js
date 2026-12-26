const { Schema } = require('mongoose');

// The answer of one supervisor to a log or a document.
module.exports = new Schema(
  { by: { type: Schema.Types.ObjectId, ref: 'User' }, decision: { type: String, enum: ['Approved', 'Changes asked'] }, comment: String, at: Date },
  { _id: false }
);
