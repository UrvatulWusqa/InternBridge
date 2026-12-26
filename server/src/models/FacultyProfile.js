const { Schema, model } = require('mongoose');

const facultyProfileSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    name: { type: String, required: true, trim: true },
    designation: String,
    expertise: [String],
    maxInterns: { type: Number, min: 1, default: 5 }
  },
  { timestamps: true }
);

module.exports = model('FacultyProfile', facultyProfileSchema, 'facultyProfiles');
