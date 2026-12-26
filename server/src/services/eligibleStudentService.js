const { parse } = require('csv-parse/sync');
const EligibleStudent = require('../models/EligibleStudent');
const { cleanRegistrationNo, isRegistrationNo, emailOf, isStudentEmail } = require('./studentIdService');
const { badRequest } = require('./errors');

const MAX_ROWS = 5000;

// Accepted headings, compared without spaces, dots and capitals.
const headings = {
  registrationNo: ['registrationno', 'registrationnumber', 'regno'],
  name: ['name', 'studentname', 'fullname'],
  email: ['universityemail', 'email'],
  program: ['program', 'programme', 'degreeprogram'],
  completedSemesters: ['completedsemesters', 'semesters'],
  cgpa: ['cgpa']
};

function toColumn(heading) {
  const key = heading.toLowerCase().replace(/[^a-z]/g, '');
  return Object.keys(headings).find((column) => headings[column].includes(key)) || false;
}

function readCsv(buffer) {
  let rows;
  try {
    rows = parse(buffer, {
      bom: true, trim: true, skip_empty_lines: true, relax_column_count: true, delimiter: [',', ';'], info: true,
      columns: (header) => header.map(toColumn)
    });
  } catch {
    throw badRequest('INVALID_CSV', 'The CSV file could not be read');
  }
  if (!rows.length) throw badRequest('INVALID_CSV', 'The CSV file has no student rows');
  if (rows.length > MAX_ROWS) throw badRequest('INVALID_CSV', `The CSV file has more than ${MAX_ROWS} rows`);
  const found = rows[0].info.columns.map((c) => c.name);
  const missing = Object.keys(headings).filter((column) => !found.includes(column));
  if (missing.length) throw badRequest('INVALID_CSV', `Missing columns: ${missing.join(', ')}`);
  return rows.map(({ record, info }) => ({ line: info.lines, record }));
}

function checkRow(record) {
  const row = {
    registrationNo: cleanRegistrationNo(record.registrationNo || ''),
    name: record.name || '',
    email: (record.email || '').toLowerCase(),
    program: record.program || '',
    completedSemesters: /^\d{1,2}$/.test(record.completedSemesters || '') ? Number(record.completedSemesters) : NaN,
    cgpa: /^\d(\.\d+)?$/.test(record.cgpa || '') ? Number(record.cgpa) : NaN
  };
  const problems = [];
  if (!isRegistrationNo(row.registrationNo)) problems.push('the registration number must look like FA23-BCS-101');
  else if (!isStudentEmail(row.email, row.registrationNo)) problems.push(`the email must be ${emailOf(row.registrationNo)}`);
  if (!row.name || row.name.length > 100) problems.push('missing or too long name');
  if (!row.program || row.program.length > 100) problems.push('missing or too long program');
  if (!(row.completedSemesters <= 16)) problems.push('completed semesters must be a whole number');
  if (!(row.cgpa <= 4)) problems.push('CGPA must be between 0 and 4');
  return { row, problems };
}

async function importStudents(buffer) {
  const problems = [];
  const report = (line, registrationNo, message) => problems.push({ line, registrationNo, message });

  const rows = [];
  const seenNumbers = new Set();
  const seenEmails = new Set();
  for (const { line, record } of readCsv(buffer)) {
    const { row, problems: found } = checkRow(record);
    if (found.length) report(line, row.registrationNo, found.join('; '));
    else if (seenNumbers.has(row.registrationNo)) report(line, row.registrationNo, 'duplicate registration number in this file');
    else if (seenEmails.has(row.email)) report(line, row.registrationNo, 'duplicate email in this file');
    else {
      seenNumbers.add(row.registrationNo);
      seenEmails.add(row.email);
      rows.push({ line, row });
    }
  }

  const existing = await EligibleStudent.find({
    $or: [{ registrationNo: { $in: [...seenNumbers] } }, { email: { $in: [...seenEmails] } }]
  });
  const byNumber = new Map(existing.map((s) => [s.registrationNo, s]));
  const byEmail = new Map(existing.map((s) => [s.email, s]));

  const warnings = [];
  const operations = [];
  let added = 0;
  let updated = 0;
  for (const { line, row } of rows) {
    const current = byNumber.get(row.registrationNo);
    const emailOwner = byEmail.get(row.email);
    if (emailOwner && emailOwner.registrationNo !== row.registrationNo) {
      report(line, row.registrationNo, `email already belongs to ${emailOwner.registrationNo}`);
      continue;
    }
    if (!current) {
      operations.push({ insertOne: { document: row } });
      added += 1;
      continue;
    }
    // The email of a claimed account is that student's login, so it never changes here.
    const { email, ...details } = row;
    if (current.claimedBy && current.email !== email) {
      warnings.push({ line, registrationNo: row.registrationNo, message: 'details updated, but the email was kept because the student has an account' });
    }
    // The filter repeats the check, in case the student signs up during the import.
    operations.push({ updateOne: { filter: { _id: current._id }, update: { $set: details } } });
    if (!current.claimedBy && current.email !== email) {
      operations.push({ updateOne: { filter: { _id: current._id, claimedBy: null }, update: { $set: { email } } } });
    }
    updated += 1;
  }

  if (operations.length) await EligibleStudent.bulkWrite(operations);
  problems.sort((a, b) => a.line - b.line);
  return { added, updated, skipped: problems.length, problems, warnings };
}

async function listStudents({ search = '', page = 1 }) {
  const pageSize = 50;
  const filter = {};
  if (search) {
    const pattern = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ registrationNo: pattern }, { name: pattern }, { email: pattern }];
  }
  const [students, total] = await Promise.all([
    EligibleStudent.find(filter).sort({ registrationNo: 1 }).skip((page - 1) * pageSize).limit(pageSize),
    EligibleStudent.countDocuments(filter)
  ]);
  return {
    total, page, pageSize,
    students: students.map(({ _id, registrationNo, name, email, program, completedSemesters, cgpa, claimedBy }) => ({
      id: _id, registrationNo, name, email, program, completedSemesters, cgpa, hasAccount: Boolean(claimedBy)
    }))
  };
}

module.exports = { importStudents, listStudents };
