const User = require('../models/User');
const EligibleStudent = require('../models/EligibleStudent');
const StudentProfile = require('../models/StudentProfile');
const FacultyProfile = require('../models/FacultyProfile');
const RecruiterProfile = require('../models/RecruiterProfile');

const mapBy = (records, field) => new Map(records.map((r) => [String(r[field]), r]));

/** What other people may see about students. Only officers and the student get the CGPA. */
async function findStudents(userIds) {
  const [users, listed, profiles] = await Promise.all([
    User.find({ _id: { $in: userIds } }),
    EligibleStudent.find({ claimedBy: { $in: userIds } }),
    StudentProfile.find({ user: { $in: userIds } })
  ]);
  const byUser = mapBy(listed, 'claimedBy');
  const profileByUser = mapBy(profiles, 'user');
  return new Map(users.map((user) => {
    const id = String(user._id);
    const entry = byUser.get(id);
    const profile = profileByUser.get(id);
    return [id, {
      id: user._id, email: user.email, name: entry?.name || user.email, registrationNo: entry?.registrationNo,
      program: entry?.program, completedSemesters: entry?.completedSemesters, cgpa: entry?.cgpa,
      contact: profile?.contact, preferredField: profile?.preferredField, skills: profile?.skills ?? [], cvFile: profile?.cvFile
    }];
  }));
}

const withoutCgpa = (student) => student && { ...student, cgpa: undefined };

async function findFaculty(userIds) {
  const profiles = await FacultyProfile.find({ user: { $in: userIds } }).populate('user', 'email');
  return new Map(profiles.map((p) => [String(p.user._id),
    { id: p.user._id, name: p.name, designation: p.designation, email: p.user.email }]));
}

/** The company id of a recruiter. */
const companyOf = async (user) => (await RecruiterProfile.findOne({ user: user._id }))?.company ?? null;

/** The email of the account that evaluates the interns of a company. */
const recruiterEmail = async (company) => (await RecruiterProfile.findOne({ company }).populate('user', 'email'))?.user?.email;

module.exports = { findStudents, withoutCgpa, findFaculty, companyOf, recruiterEmail };
