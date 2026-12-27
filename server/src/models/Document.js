const { Schema, model } = require('mongoose');
const review = require('./review');

const documentSchema = new Schema(
  {
    internship: { type: Schema.Types.ObjectId, ref: 'Internship', required: true },
    type: { type: String, enum: ['proposal', 'progress', 'summary', 'finalReport'], required: true },
    number: { type: Number, default: 1 }, // Progress reports are numbered 1, 2, 3...
    content: Schema.Types.Mixed, // The text of a progress report, and of documents from before the uploads
    file: Schema.Types.ObjectId,
    status: { type: String, enum: ['Draft', 'Submitted', 'Changes asked', 'Reviewed'], required: true },
    submittedAt: Date, // The first submission decides whether the document is late.
    review,
    counts: Boolean // For late work only. The officer decides.
  },
  { timestamps: true }
);
documentSchema.index({ internship: 1, type: 1, number: 1 }, { unique: true });

module.exports = model('Document', documentSchema);
