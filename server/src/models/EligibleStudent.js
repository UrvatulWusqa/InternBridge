const { Schema, model } = require('mongoose');

const eligibleStudentSchema = new Schema(
  {
    registrationNo: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    program: { type: String, required: true, trim: true },
    completedSemesters: { type: Number, required: true, min: 0 },
    cgpa: { type: Number, required: true, min: 0, max: 4 },
    claimedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

module.exports = model('EligibleStudent', eligibleStudentSchema, 'eligibleStudents');
