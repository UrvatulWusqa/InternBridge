const mongoose = require('mongoose');
const Document = require('../models/Document');
const Internship = require('../models/Internship');
const WeeklyLog = require('../models/WeeklyLog');
const { schedule, isLate } = require('./scheduleService');
const { today, clock } = require('./dateService');
const { reviewer, titles } = require('../config/documents');
const { saveFile, deleteFile } = require('./fileService');
const { sendUpdate } = require('./emailService');
const { badRequest, conflict, forbidden, notFound } = require('./errors');

// The student can submit work in these statuses, late or not.
const SUBMITTING = ['Active', 'Documents due'];
const now = () => new Date(clock.now());

/** An approved log is final, unless the other supervisor asked for changes. */
const isLogLocked = ({ siteReview, facultyReview }) => {
  const decisions = [siteReview?.decision, facultyReview?.decision];
  return decisions.includes('Approved') && !decisions.includes('Changes asked');
};
const shownReview = (review) => (review ? { decision: review.decision, comment: review.comment, at: review.at } : undefined);
/** The uploaded forms, without the id of the officer. */
const shownForms = (forms = {}) => Object.fromEntries(Object.entries(forms).filter(([, form]) => form?.file)
  .map(([key, { file, at, review }]) => [key, { file, at, review: shownReview(review) }]));

/** One line of the schedule together with what was submitted for it. Drafts are private to the student. */
function toItem(user, internship, planned, record, { locked, details }) {
  const found = record && (record.status !== 'Draft' || user.role === 'student') ? record : undefined;
  return {
    ...planned,
    id: found?._id,
    status: found?.status ?? 'Not submitted',
    submittedAt: found?.submittedAt,
    late: isLate(found?.submittedAt, planned.due),
    overdue: !found?.submittedAt && planned.due < today(),
    counts: found?.counts,
    ...(user.role === 'student' && {
      editable: SUBMITTING.includes(internship.status) && planned.opens <= today() && !(found && locked(found))
    }),
    ...(found && details(found))
  };
}

const documentLocked = (document) => document.status === 'Reviewed';
const titleOf = ({ type, number }) => (type === 'progress' ? `${titles[type]} ${number}` : titles[type]);

/** Documents and logs of several internships. `full` adds what the student wrote. */
async function workOf(user, internships, full) {
  const filter = { internship: { $in: internships.map((i) => i._id) } };
  const [documents, logs] = await Promise.all([Document.find(filter), WeeklyLog.find(filter)]);
  const documentBy = new Map(documents.map((d) => [`${d.internship}/${d.type}/${d.number}`, d]));
  const logBy = new Map(logs.map((l) => [`${l.internship}/${l.week}`, l]));
  return new Map(internships.map((internship) => {
    const plan = schedule(internship);
    // The reports and the summary say what the student thinks of the company, so the company sees only the proposal.
    const visible = plan.documents.filter((d) => user.role !== 'recruiter' || d.type === 'proposal');
    return [String(internship._id), {
      documents: visible.map((d) => toItem(user, internship, { ...d, title: titleOf(d) }, documentBy.get(`${internship._id}/${d.type}/${d.number}`), {
        locked: documentLocked,
        details: (found) => ({ file: found.file, review: shownReview(found.review), ...(full && { content: found.content }) })
      })),
      logs: plan.logs.map((l) => toItem(user, internship, l, logBy.get(`${internship._id}/${l.week}`), {
        locked: isLogLocked,
        details: (found) => ({
          file: found.file, siteReview: shownReview(found.siteReview), facultyReview: shownReview(found.facultyReview)
        })
      }))
    }];
  }));
}

/** The kinds of work that were really submitted. Marks for the other kinds have to be 0. */
async function submittedKinds(internship) {
  const [types, log] = await Promise.all([
    Document.distinct('type', { internship: internship._id, status: { $ne: 'Draft' } }),
    WeeklyLog.exists({ internship: internship._id, status: 'Submitted' })
  ]);
  return new Set([...types, ...(log ? ['log'] : [])]);
}

function requireOpen(internship, planned) {
  if (!planned) throw badRequest('INVALID_INPUT', 'This internship does not need that');
  if (!SUBMITTING.includes(internship.status)) {
    throw conflict('NOT_OPEN', internship.status === 'Awaiting agreement'
      ? 'The internship has not started yet' : 'Work can no longer be submitted for this internship');
  }
  if (planned.opens > today()) throw conflict('NOT_OPEN', `You can submit this from ${planned.opens}`);
}
const locked = () => conflict('LOCKED', 'A supervisor already approved this, so it cannot change');

/** Creates or replaces a document and returns the old one. The unique index refuses the change when it is already reviewed. */
async function saveDocument(internship, { type, number = 1, draft = false, content, file }) {
  requireOpen(internship, schedule(internship).documents.find((d) => d.type === type && d.number === number));
  const key = { internship: internship._id, type, number };
  const existing = await Document.findOne(key);
  if (draft && existing?.submittedAt) throw conflict('ALREADY_SUBMITTED', 'This was already submitted, so it cannot become a draft again');
  const set = { status: draft ? 'Draft' : 'Submitted', ...(file ? { file } : { content }) };
  if (!draft) set.submittedAt = existing?.submittedAt ?? now();
  try {
    return await Document.findOneAndUpdate({ ...key, status: { $ne: 'Reviewed' } }, { $set: set, $unset: { review: 1 } }, { upsert: true });
  } catch (err) {
    if (err.code === 11000) throw locked();
    throw err;
  }
}

/** Stores the PDF, then runs `save`, which returns the old record. Removes the file that is no longer used. */
async function withFile(internship, upload, kind, save) {
  const file = await saveFile(upload, { kind, internship: internship._id });
  let previous;
  try {
    previous = await save(file);
  } catch (err) {
    await deleteFile(file);
    throw err;
  }
  await deleteFile(previous?.file);
}

const uploadDocument = (internship, type, upload) =>
  withFile(internship, upload, 'work', (file) => saveDocument(internship, { type, file }));

/** The filled agreement or registration form. It can be replaced until the officer approves it. */
function uploadForm(internship, type, upload) {
  if (['Pending approval', 'Awaiting supervisor'].includes(internship.status)) {
    throw conflict('NOT_OPEN', 'You can upload this once your faculty supervisor is assigned');
  }
  if (internship.status !== 'Awaiting agreement') throw conflict('NOT_OPEN', 'This form can no longer be uploaded');
  return withFile(internship, upload, 'form', async (file) => {
    const old = await Internship.findOneAndUpdate(
      { _id: internship._id, status: 'Awaiting agreement', [`forms.${type}.review.decision`]: { $ne: 'Approved' } },
      { $set: { [`forms.${type}`]: { file, at: now() } } }); // This also removes the old review.
    if (!old) throw conflict('LOCKED', 'The Internship Office already approved this form, so it cannot change');
    return old.forms?.[type];
  });
}

async function reviewForm(officer, internship, type, { decision, comment, file }) {
  if (decision === 'Changes asked' && !comment) throw badRequest('INVALID_INPUT', 'Say what should change', { comment: 'Tell the student what to change' });
  const field = `forms.${type}`;
  // The file must be the one that the officer read, because the student may have replaced it just now.
  const updated = await Internship.findOneAndUpdate(
    { _id: internship._id, status: 'Awaiting agreement', [`${field}.file`]: file, [`${field}.review`]: { $exists: false } },
    { $set: { [`${field}.review`]: { by: officer._id, decision, comment, at: now() } } });
  if (!updated) throw conflict('INVALID_STATUS', 'This form was already reviewed or just changed. Please reload the page');
}

function createLog(internship, week, upload) {
  requireOpen(internship, schedule(internship).logs.find((l) => l.week === week));
  return withFile(internship, upload, 'work', async (file) => {
    try {
      await WeeklyLog.create({ internship: internship._id, week, file, status: 'Submitted', submittedAt: now() });
    } catch (err) {
      if (err.code === 11000) throw conflict('DUPLICATE_LOG', `There is already a log for week ${week}`);
      throw err;
    }
  });
}

function updateLog(internship, log, upload) {
  requireOpen(internship, schedule(internship).logs.find((l) => l.week === log.week));
  const asked = 'Changes asked';
  return withFile(internship, upload, 'work', async (file) => {
    const old = await WeeklyLog.findOneAndUpdate(
      {
        _id: log._id,
        $or: [
          { 'siteReview.decision': asked }, { 'facultyReview.decision': asked },
          { 'siteReview.decision': { $ne: 'Approved' }, 'facultyReview.decision': { $ne: 'Approved' } }
        ]
      },
      {
        $set: { file },
        $unset: { siteReview: 1, facultyReview: 1 } // The log changed, so both read it again.
      });
    if (!old) throw locked();
    return old;
  });
}

const models = { documents: Document, logs: WeeklyLog };

/** Finds a log or a document. The caller checks who owns its internship. */
async function findRecord(kind, id) {
  const record = mongoose.isValidObjectId(id) ? await models[kind].findById(id) : null;
  if (!record) throw notFound('Not found');
  return record;
}

async function review(user, internship, kind, record, { decision, comment }) {
  if (kind === 'documents' && reviewer[record.type] !== user.role) throw forbidden('This document is not yours to review');
  if (record.status === 'Draft') throw notFound('Not found'); // Nobody should learn about a draft.
  if (decision === 'Changes asked') {
    if (!comment) throw badRequest('INVALID_INPUT', 'Say what should change', { comment: 'Tell the student what to change' });
    if (!SUBMITTING.includes(internship.status)) {
      throw conflict('NOT_OPEN', 'The evaluation has started, so the student can no longer change this');
    }
  }
  const field = kind === 'documents' ? 'review' : user.role === 'faculty' ? 'facultyReview' : 'siteReview';
  const set = { [field]: { by: user._id, decision, comment, at: now() } };
  if (kind === 'documents') set.status = decision === 'Approved' ? 'Reviewed' : 'Changes asked';
  // Matching updatedAt refuses the review when the student changes the text at the same moment.
  const updated = await models[kind].findOneAndUpdate(
    { _id: record._id, updatedAt: record.updatedAt, status: 'Submitted', [`${field}.decision`]: { $exists: false } }, { $set: set });
  if (!updated) throw conflict('INVALID_STATUS', 'This was already reviewed or just changed. Please reload the page');
}

/** The officer decides whether late work counts. It informs the markers and never changes a mark. */
async function setCounts(internship, kind, record, counts) {
  const planned = schedule(internship)[kind].find((p) => (kind === 'logs' ? p.week === record.week : p.type === record.type && p.number === record.number));
  if (!isLate(record.submittedAt, planned?.due)) throw conflict('NOT_LATE', 'This was not submitted late');
  if (['Passed', 'Failed'].includes(internship.status)) throw conflict('LOCKED', 'The result is final');
  await models[kind].updateOne({ _id: record._id }, { $set: { counts } });
}

const nameOf = (kind, record) => (kind === 'logs' ? `Week ${record.week} log` : titleOf(record));
const notifyChanges = (view, kind, record, comment) =>
  sendUpdate(view.student.email, `${nameOf(kind, record)}: changes asked`, `Your supervisor asks you to change this and submit it again: ${comment}`);

module.exports = {
  workOf, submittedKinds, saveDocument, uploadDocument, uploadForm, reviewForm, shownForms, createLog, updateLog, findRecord, review, setCounts, notifyChanges, nameOf
};
