const Evaluation = require('../models/Evaluation');
const { evaluationOf } = require('../config/marking');
const { checkScores, pickScores, totalOf, maxOf, resultOf } = require('./markingService');
const { submittedKinds } = require('./workService');
const { evaluationDue } = require('./scheduleService');
const { today, clock } = require('./dateService');
const { badRequest, conflict, forbidden } = require('./errors');

const TYPES = ['company', 'faculty', 'office'];
// The company can evaluate once the internship has ended. The other two wait for the final documents.
const OPEN_IN = { company: ['Documents due', 'Under evaluation'], faculty: ['Under evaluation'], office: ['Under evaluation'] };

/** Each evaluator enters only their own marks. The type follows from the role, never from the request. */
async function saveEvaluation(user, internship, { type, scores, comments, draft = false, confirmed }) {
  const own = evaluationOf[user.role];
  if (type !== undefined && type !== own) throw forbidden('You can enter only your own marks');
  if (!OPEN_IN[own].includes(internship.status)) {
    throw conflict('NOT_OPEN', own === 'company' ? 'You can evaluate the intern once the internship has ended' : 'Marks can be entered once the evaluation has started');
  }
  const errors = checkScores(own, scores, { draft, submitted: own === 'company' ? new Set() : await submittedKinds(internship) }) ?? {};
  if (own === 'company' && !draft && confirmed !== true) errors.confirmed = 'Confirm this evaluation';
  if (Object.keys(errors).length) throw badRequest('INVALID_INPUT', 'Check the marks', errors);

  const kept = pickScores(own, scores);
  const set = { evaluator: user._id, scores: kept, total: totalOf(own, kept), comments: comments ?? '' };
  if (!draft) set.submittedAt = new Date(clock.now());
  try {
    // Only a draft matches. When the marks are already submitted, the unique index refuses a second record.
    await Evaluation.findOneAndUpdate({ internship: internship._id, type: own, submittedAt: null }, { $set: set }, { upsert: true });
  } catch (err) {
    if (err.code === 11000) throw conflict('LOCKED', 'These marks were already submitted and cannot change');
    throw err;
  }
}

/** What this person may see of the marks. */
function visible(user, internship, records) {
  const finished = ['Passed', 'Failed'].includes(internship.status);
  const own = evaluationOf[user.role];
  const types = user.role === 'officer' || (user.role === 'student' && finished) ? TYPES : own ? [own] : [];
  return Object.fromEntries(types.map((type) => {
    const record = records.find((r) => r.type === type);
    const shown = record && (record.submittedAt || type === own); // A draft is private.
    const due = evaluationDue(internship);
    return [type, {
      submitted: Boolean(record?.submittedAt),
      open: type === own && !record?.submittedAt && OPEN_IN[type].includes(internship.status),
      max: maxOf(type),
      ...(type === 'company' && { due, overdue: !record?.submittedAt && OPEN_IN.company.includes(internship.status) && due < today() }),
      ...(shown && { scores: Object.fromEntries(record.scores ?? []), total: record.total, comments: record.comments })
    }];
  }));
}

async function evaluationsOf(user, internships) {
  const records = await Evaluation.find({ internship: { $in: internships.map((i) => i._id) } });
  return new Map(internships.map((i) => [String(i._id), visible(user, i, records.filter((r) => r.internship.equals(i._id)))]));
}

/** The result, or null while marks are missing. */
async function findResult(internship) {
  const records = await Evaluation.find({ internship: internship._id, submittedAt: { $ne: null } });
  if (records.length < TYPES.length) return null;
  return resultOf(Object.fromEntries(records.map((r) => [r.type, r.total])));
}

module.exports = { saveEvaluation, evaluationsOf, findResult };
