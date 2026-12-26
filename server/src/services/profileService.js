const StudentProfile = require('../models/StudentProfile');
const RecruiterProfile = require('../models/RecruiterProfile');
const { findStudents } = require('./peopleService');
const { saveFile, deleteFile, fileName } = require('./fileService');

/** Removes repeated skills, whatever their capitals. */
const uniqueSkills = (skills) => [...new Map(skills.map((s) => [s.toLowerCase(), s])).values()];

async function getProfile(user) {
  if (user.role === 'recruiter') {
    const { name, designation, phone } = await RecruiterProfile.findOne({ user: user._id });
    return { name, designation, phone, email: user.email };
  }
  const student = (await findStudents([user._id])).get(String(user._id));
  return { ...student, cvName: await fileName(student.cvFile) };
}

async function updateProfile(user, data) {
  if (user.role === 'recruiter') await RecruiterProfile.updateOne({ user: user._id }, data);
  else await StudentProfile.updateOne({ user: user._id }, { ...data, skills: uniqueSkills(data.skills) }, { runValidators: true });
  return getProfile(user);
}

async function replaceCv(user, file) {
  const cvFile = await saveFile(file, { kind: 'cv' });
  const old = await StudentProfile.findOneAndUpdate({ user: user._id }, { cvFile });
  await deleteFile(old.cvFile);
  return getProfile(user);
}

module.exports = { getProfile, updateProfile, replaceCv, uniqueSkills };
