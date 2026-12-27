const mongoose = require('mongoose');
const Company = require('../models/Company');
const RecruiterProfile = require('../models/RecruiterProfile');
const StudentProfile = require('../models/StudentProfile');
const Application = require('../models/Application');
const Document = require('../models/Document');
const WeeklyLog = require('../models/WeeklyLog');
const Template = require('../models/Template');
const Internship = require('../models/Internship');
const { notFound } = require('./errors');

const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'files' });

function saveFile(file, metadata) {
  return new Promise((resolve, reject) => {
    const stream = bucket().openUploadStream(file.originalname, { metadata });
    stream.on('finish', () => resolve(stream.id));
    stream.on('error', reject);
    stream.end(file.buffer);
  });
}

// Used for clean-up, so a file that is already gone is not a problem.
async function deleteFile(id) {
  if (!id) return;
  try {
    await bucket().delete(new mongoose.Types.ObjectId(String(id)));
  } catch (err) {
    console.error('Could not delete file', String(id), err.message);
  }
}

/** The student, the faculty supervisor and the officer. The company opens only the proposal and the logs of its own interns. */
async function canOpenWork(user, fileId) {
  const document = await Document.findOne({ file: fileId });
  const work = document ?? (await WeeklyLog.findOne({ file: fileId }));
  if (!work) return false;
  if (user.role === 'officer') return true;
  if (user.role !== 'recruiter') return isOwnInternship(user, { _id: work.internship });
  if (document && document.type !== 'proposal') return false;
  const profile = await RecruiterProfile.findOne({ user: user._id });
  return Boolean(await Internship.exists({ _id: work.internship, company: profile?.company ?? null }));
}
const isOwnInternship = async (user, filter) =>
  Boolean(await Internship.exists({ ...filter, $or: [{ student: user._id }, { facultySupervisor: user._id }] }));

// One rule for each kind of file. A kind without a rule is refused.
const accessRules = {
  async 'company-document'(user, fileId) {
    if (user.role === 'officer') return true;
    if (user.role !== 'recruiter') return false;
    const profile = await RecruiterProfile.findOne({ user: user._id });
    // Earlier documents stay readable, because the review history shows them.
    return Boolean(profile && (await Company.exists({
      _id: profile.company, $or: [{ documentFile: fileId }, { 'reviewHistory.items.file': fileId }, { 'reviewHistory.items.oldFile': fileId }]
    })));
  },
  work: canOpenWork,
  'final-report': canOpenWork, // The kind of reports from before the other uploads
  // The agreement and the registration form. They show the CGPA, so the company does not see them.
  async form(user, fileId) {
    const internship = await Internship.findOne({ $or: [{ 'forms.agreement.file': fileId }, { 'forms.registration.file': fileId }] });
    if (!internship || user.role === 'recruiter') return false;
    return user.role === 'officer' || isOwnInternship(user, { _id: internship._id });
  },
  // Blank forms are for everyone who is signed in.
  template: async (user, fileId) => Boolean(await Template.exists({ file: fileId })),
  // The student, the officer, and companies that the student has applied to.
  async cv(user, fileId) {
    const profile = await StudentProfile.findOne({ cvFile: fileId });
    if (!profile) return false;
    if (user.role === 'officer' || profile.user.equals(user._id)) return true;
    if (user.role !== 'recruiter') return false;
    const recruiter = await RecruiterProfile.findOne({ user: user._id });
    return Boolean(await Application.exists({
      student: profile.user, company: recruiter?.company ?? null, status: { $ne: 'Withdrawn' }
    }));
  }
};

async function fileName(id) {
  if (!id) return undefined;
  const [file] = await bucket().find({ _id: id }).toArray();
  return file?.filename;
}

async function openFile(user, id) {
  if (!mongoose.isValidObjectId(id)) throw notFound('File not found');
  const fileId = new mongoose.Types.ObjectId(String(id));
  const [file] = await bucket().find({ _id: fileId }).toArray();
  const rule = file && accessRules[file.metadata?.kind];
  if (!rule || !(await rule(user, fileId))) throw notFound('File not found');
  return { file, stream: bucket().openDownloadStream(fileId) };
}

module.exports = { saveFile, deleteFile, openFile, fileName };
