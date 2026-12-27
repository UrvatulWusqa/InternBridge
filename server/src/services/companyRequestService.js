const mongoose = require('mongoose');
const RecruiterProfile = require('../models/RecruiterProfile');
const REQUESTS = require('../config/companyRequests');
const { saveFile, deleteFile } = require('./fileService');
const { badRequest, conflict } = require('./errors');

const text = (value) => (typeof value === 'string' ? value.trim() : '');

/** Turns the officer's ticks into the list that is stored. At least one item is needed. */
function readRequest(items = []) {
  const errors = {};
  const chosen = new Map();
  for (const item of items) {
    const key = item?.key;
    if (!Object.hasOwn(REQUESTS, key) || chosen.has(key)) throw badRequest('INVALID_INPUT', 'Choose items from the list', { items: 'Choose items from the list' });
    const { label, describe } = REQUESTS[key];
    const detail = describe ? text(item.detail) : '';
    const note = text(item.note);
    if (describe && !detail) errors[`${key}.detail`] = 'Say what is needed';
    if (detail.length > 100) errors[`${key}.detail`] = 'Use at most 100 characters';
    if (note.length > 500) errors[`${key}.note`] = 'Use at most 500 characters';
    chosen.set(key, { key, label, ...(detail && { detail }), ...(note && { note }) });
  }
  if (!chosen.size) errors.items = 'Choose at least one item';
  if (Object.keys(errors).length) throw badRequest('INVALID_INPUT', 'Say what the company has to send', errors);
  return [...chosen.values()];
}

/** For example "Additional document: Tax certificate. Note: The one from this year". */
const describeItem = ({ label, detail, note }) => `${label}${detail ? `: ${detail}` : ''}${note ? `. Note: ${note}` : ''}`;

/** The items that the company has to answer now. Requests from before this list existed have none. */
const openItems = (company) => (company.status === 'More info needed' && company.reviewHistory.at(-1)?.items) || [];

/** After a request with items, the company can change its details only by answering a request. */
const isLocked = (company) =>
  ['More info needed', 'Pending review'].includes(company.status) && company.reviewHistory.some((entry) => entry.items?.length);
function requireUnlocked(company) {
  if (company && isLocked(company)) throw conflict('LOCKED', 'Only the details that the Internship Office asked for can change now');
}

/** Refuses an answer that is missing, and anything that was not asked for. */
function checkAnswers(items, body, files) {
  const errors = {};
  const wanted = items.flatMap(({ key }) => (REQUESTS[key].file ? key : REQUESTS[key].fields));
  const sent = [...Object.keys(body).filter((field) => field !== 'message'), ...Object.keys(files)];
  for (const field of sent) if (!wanted.includes(field)) errors[field] = 'This was not asked for';
  if (Object.keys(errors).length) throw badRequest('NOT_REQUESTED', 'Send only what the Internship Office asked for', errors);
  for (const field of wanted) {
    if (!sent.includes(field)) errors[field] = field in REQUESTS && REQUESTS[field].file ? 'Choose a PDF' : 'Fill in this field';
  }
  if (Object.keys(errors).length) throw badRequest('INVALID_INPUT', 'Answer every item', errors);
}

/**
 * Saves the answers of a company. `changeStatus` returns it to the review in the same transaction,
 * so the details, the contact and the history always agree.
 */
async function saveReply(user, company, profile, { message, ...body }, files, changeStatus) {
  const items = openItems(company).map((item) => item.toObject());
  if (!items.length) throw conflict('INVALID_STATUS', 'The Internship Office is not waiting for an answer');
  checkAnswers(items, body, files);

  const saved = {};
  try {
    for (const [key, file] of Object.entries(files)) saved[key] = await saveFile(file, { kind: 'company-document' });
    const set = {};
    const contact = (c) => [c.name, c.designation, c.phone].join(', ');
    const answers = {
      document: () => { set.documentFile = saved.document; return { file: saved.document, oldFile: company.documentFile }; },
      additionalDocument: () => ({ file: saved.additionalDocument }),
      registrationNo: () => {
        Object.assign(set, { registrationType: body.registrationType, registrationNo: body.registrationNo });
        return { answer: `${body.registrationType} ${body.registrationNo}`, old: `${company.registrationType} ${company.registrationNo}` };
      },
      name: () => { set.name = body.name; return { answer: body.name, old: company.name }; },
      website: () => { set.website = body.website; return { answer: body.website, old: company.website || 'Not given' }; },
      contact: () => ({ answer: contact({ ...body, name: body.contactName }), old: contact(profile) }),
      other: () => ({ answer: body.other })
    };
    const answered = items.map((item) => ({ ...item, ...answers[item.key]() }));
    return await mongoose.connection.transaction(async (session) => {
      if (body.contactName) {
        await RecruiterProfile.updateOne({ _id: profile._id },
          { name: body.contactName, designation: body.designation, phone: body.phone }, { session });
      }
      return changeStatus(company, 'Pending review', { actor: 'recruiter', by: user._id, comment: message, items: answered, set, session });
    });
  } catch (err) {
    await Promise.all(Object.values(saved).map(deleteFile));
    throw err;
  }
}

module.exports = { readRequest, describeItem, requireUnlocked, saveReply };
