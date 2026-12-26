const { Schema, model } = require('mongoose');

const studentProfileSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    registrationNo: { type: String, required: true, unique: true },
    contact: String,
    preferredField: String,
    skills: [String],
    cvFile: Schema.Types.ObjectId
  },
  { timestamps: true }
);

module.exports = model('StudentProfile', studentProfileSchema, 'studentProfiles');
