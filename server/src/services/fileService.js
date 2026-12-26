const mongoose = require('mongoose');
const Company = require('../models/Company');
const RecruiterProfile = require('../models/RecruiterProfile');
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
    await bucket().delete(id);
  } catch (err) {
    console.error('Could not delete file', String(id), err.message);
  }
}

// One rule for each kind of file. A kind without a rule is refused.
const accessRules = {
  async 'company-document'(user, fileId) {
    if (user.role === 'officer') return true;
    if (user.role !== 'recruiter') return false;
    const profile = await RecruiterProfile.findOne({ user: user._id });
    return Boolean(profile && (await Company.exists({ _id: profile.company, documentFile: fileId })));
  }
};

async function openFile(user, id) {
  if (!mongoose.isValidObjectId(id)) throw notFound('File not found');
  const fileId = new mongoose.Types.ObjectId(String(id));
  const [file] = await bucket().find({ _id: fileId }).toArray();
  const rule = file && accessRules[file.metadata?.kind];
  if (!rule || !(await rule(user, fileId))) throw notFound('File not found');
  return { file, stream: bucket().openDownloadStream(fileId) };
}

module.exports = { saveFile, deleteFile, openFile };
