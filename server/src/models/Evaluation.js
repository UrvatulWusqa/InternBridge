const { Schema, model } = require('mongoose');

const evaluationSchema = new Schema(
  {
    internship: { type: Schema.Types.ObjectId, ref: 'Internship', required: true },
    type: { type: String, enum: ['company', 'faculty', 'office'], required: true },
    evaluator: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    scores: { type: Map, of: Number },
    total: Number,
    comments: String,
    submittedAt: Date // Empty for a draft. Once it is set, nothing can change.
  },
  { timestamps: true }
);
evaluationSchema.index({ internship: 1, type: 1 }, { unique: true });

module.exports = model('Evaluation', evaluationSchema);
