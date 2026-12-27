process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-1234';
process.env.APP_URL = 'http://localhost:4200';
process.env.EMAIL_TOKEN_HOURS = '24';
process.env.MAX_UPLOAD_MB = '1';
// The laptop's time zone must never matter, so the tests run in a distant one.
process.env.TZ = 'America/Los_Angeles';

const assert = require('node:assert/strict');
const fs = require('fs');
const { before, after, beforeEach } = require('node:test');
const mongoose = require('mongoose');
const request = require('supertest');

// Use the installed MongoDB when there is one. Otherwise the package downloads it.
const installed = 'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe';
if (!process.env.MONGOMS_SYSTEM_BINARY && fs.existsSync(installed)) {
  process.env.MONGOMS_SYSTEM_BINARY = installed;
  process.env.MONGOMS_SYSTEM_BINARY_VERSION_CHECK = 'false';
}
const { MongoMemoryReplSet } = require('mongodb-memory-server');

const createApp = require('../src/app');
const { clock, today, addDays } = require('../src/services/dateService');
const { connectDatabase } = require('../src/config/database');
const { hashPassword } = require('../src/services/authService');
const { outbox } = require('../src/services/emailService');
const User = require('../src/models/User');
const EligibleStudent = require('../src/models/EligibleStudent');

const app = createApp();
const api = request(app);
const PASSWORD = 'Correct-horse-1';
// The start of a real Word file: a ZIP archive that names this part.
const DOCX = Buffer.from('PK\x03\x04 invented word/document.xml', 'latin1');
const PDF = Buffer.from('%PDF-1.4\n% invented test file\n%%EOF');

function useDatabase() {
  let replicaSet;
  before(async () => {
    replicaSet = await MongoMemoryReplSet.create({ replSet: { count: 1 }, instanceOpts: [{ launchTimeout: 60000 }] });
    await connectDatabase(replicaSet.getUri('internbridge_test'));
  });
  beforeEach(async () => {
    outbox.length = 0;
    const collections = await mongoose.connection.db.collections();
    await Promise.all(collections.map((c) => c.deleteMany({})));
  });
  after(async () => {
    await mongoose.disconnect();
    await replicaSet?.stop();
  });
}

const as = (token) => ({ Authorization: `Bearer ${token}` });
const lastToken = () => new URL(outbox.at(-1).link).searchParams.get('token');

/** Some emails are sent after the reply. Waits until this many exist. */
async function mails(count) {
  for (let n = 0; n < 100 && outbox.length < count; n += 1) await new Promise((done) => setTimeout(done, 20));
  if (outbox.length !== count) throw new Error(`expected ${count} emails, found ${outbox.length}`);
}

async function login(email, password = PASSWORD) {
  const res = await api.post('/api/auth/login').send({ email, password });
  if (res.status !== 200) throw new Error(`login failed: ${JSON.stringify(res.body)}`);
  return res.body.data.token;
}

async function officer(email = 'officer@test.example') {
  await User.create({ email, passwordHash: await hashPassword(PASSWORD), role: 'officer', emailVerified: true });
  return login(email);
}

const listStudent = (overrides = {}) =>
  EligibleStudent.create({
    registrationNo: 'FA23-BCS-001', name: 'Test Student', email: 'fa23-bcs-001@isbstudent.comsats.edu.pk',
    program: 'BSCS', completedSemesters: 6, cgpa: 3.1, ...overrides
  });

async function student(overrides = {}) {
  const listed = await listStudent(overrides);
  await api.post('/api/auth/register/student')
    .send({ registrationNo: listed.registrationNo, email: listed.email, password: PASSWORD }).expect(201);
  await api.post('/api/auth/verify-email').send({ token: lastToken(), password: PASSWORD }).expect(200);
  return login(listed.email);
}

async function faculty(officerToken, email = 'faculty@uni.example') {
  await api.post('/api/invitations').set(as(officerToken)).send({ email, name: 'Test Faculty' }).expect(201);
  await api.post('/api/auth/accept-invite').send({
    token: lastToken(), password: PASSWORD, designation: 'Lecturer', expertise: ['Web'], maxInterns: 5
  }).expect(200);
  return login(email);
}

const recruiterFields = (overrides = {}) => ({
  email: 'hr@company.example', password: PASSWORD, name: 'Test Recruiter', designation: 'HR Manager',
  phone: '+92 300 0000000', companyName: 'Invented Soft', registrationType: 'NTN', registrationNo: '1234567-8',
  website: 'https://company.example', ...overrides
});

function registerRecruiter(overrides, file = PDF, filename = 'licence.pdf') {
  const req = api.post('/api/auth/register/recruiter');
  for (const [key, value] of Object.entries(recruiterFields(overrides))) req.field(key, value);
  if (file) req.attach('document', file, filename);
  return req;
}

// Returns the login and company of a recruiter whose email is verified.
async function recruiter(overrides) {
  await registerRecruiter(overrides).expect(201);
  await api.post('/api/auth/verify-email').send({ token: lastToken(), password: PASSWORD }).expect(200);
  const token = await login(recruiterFields(overrides).email);
  const res = await api.get('/api/companies').set(as(token)).expect(200);
  return { token, company: res.body.data[0] };
}

// A recruiter whose company the officer has approved.
async function approvedRecruiter(officerToken, overrides) {
  const { token, company } = await recruiter(overrides);
  await api.post(`/api/companies/${company._id}/review`).set(as(officerToken)).send({ status: 'Approved' }).expect(200);
  return { token, company };
}

const vacancyFields = (overrides = {}) => ({
  title: 'Web Intern', category: 'Web development', description: 'Build screens', requiredSkills: ['Angular', 'Git'],
  mode: 'On-site', seats: 1, deadline: addDays(today(), 20), technicalWork: true, status: 'Open', ...overrides
});
const vacancy = async (token, overrides) =>
  (await api.post('/api/vacancies').set(as(token)).send(vacancyFields(overrides)).expect(201)).body.data;

// Students 1, 2, 3... with a finished profile.
async function readyStudent(n = 1) {
  const token = await student({ registrationNo: `FA23-BCS-00${n}`, name: `Student ${n}`, email: `fa23-bcs-00${n}@isbstudent.comsats.edu.pk` });
  await api.put('/api/profile').set(as(token))
    .send({ contact: '0300 0000000', preferredField: 'Web development', skills: ['Angular'] }).expect(200);
  await api.post('/api/profile/cv').set(as(token)).attach('cv', PDF, 'cv.pdf').expect(200);
  return token;
}

const offerFields = (overrides = {}) => ({
  startDate: addDays(today(), 7), endDate: addDays(today(), 7 + 41), mode: 'On-site', hoursPerWeek: 40,
  siteSupervisor: { name: 'Site Boss', designation: 'Lead', email: 'lead@company.example' }, ...overrides
});

const apply = async (token, vacancyId) =>
  (await api.post('/api/applications').set(as(token)).send({ vacancy: vacancyId }).expect(201)).body.data;
const setStatus = (token, id, status, extra = {}) =>
  api.patch(`/api/applications/${id}/status`).set(as(token)).send({ status, ...extra });

// Applies, is shortlisted and gets an offer.
async function offered(studentToken, recruiterToken, vacancyId, offer) {
  const { id } = await apply(studentToken, vacancyId);
  await setStatus(recruiterToken, id, 'Shortlisted').expect(200);
  await setStatus(recruiterToken, id, 'Offered', { offer: offerFields(offer), confirmExtraOffer: true }).expect(200);
  return id;
}

/** Moves the clock of the server to noon in Pakistan on another day. Restore it with resetClock. */
const realNow = clock.now;
const goTo = (day) => { clock.now = () => Date.parse(`${day}T12:00:00+05:00`); };
const resetClock = () => { clock.now = realNow; };

// An internship that starts today, with both forms approved.
async function running(days = 42) {
  const officerToken = await officer();
  const { token: recruiterToken } = await approvedRecruiter(officerToken);
  const { _id } = await vacancy(recruiterToken);
  const studentToken = await readyStudent();
  const start = today();
  const application = await offered(studentToken, recruiterToken, _id, { startDate: start, endDate: addDays(start, days - 1) });
  await setStatus(studentToken, application, 'Accepted').expect(200);
  const facultyToken = await faculty(officerToken);
  const facultySupervisor = String((await User.findOne({ role: 'faculty' }))._id);
  const id = (await api.get('/api/internships').set(as(studentToken))).body.data[0].id;
  const url = `/api/internships/${id}`;
  await api.post(`${url}/review`).set(as(officerToken)).send({ decision: 'Approve', facultySupervisor }).expect(200);
  for (const type of ['agreement', 'registration']) await approveForm({ url, student: studentToken, officer: officerToken }, type);
  return { officer: officerToken, recruiter: recruiterToken, student: studentToken, faculty: facultyToken, id, url, start, end: addDays(start, days - 1) };
}

const upload = (token, url, name = 'work.pdf', file = PDF) => api.post(url).set(as(token)).attach('file', file, name);
/** Uploads a document or a form of a running internship, such as 'proposal'. */
const sendFile = (i, type, token = i.student) => upload(token, `${i.url}/uploads/${type}`);
/** The officer decides about the form as it is now. Without a body it is approved. */
async function decideForm(i, type, body = {}, token = i.officer) {
  const { file } = (await api.get(i.url).set(as(i.officer))).body.data.forms[type] ?? {};
  return api.post(`${i.url}/forms/${type}/review`).set(as(token)).send({ decision: 'Approved', file, ...body });
}
async function approveForm(i, type) {
  await sendFile(i, type).expect(200);
  const res = await decideForm(i, type);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body.data;
}
const sendLog = (i, week, token = i.student) => upload(token, `${i.url}/logs`).field('week', String(week));

module.exports = {
  upload, sendFile, decideForm, approveForm, sendLog, DOCX, mails, goTo, resetClock, running,
  approvedRecruiter, vacancyFields, vacancy, readyStudent, offerFields, apply, setStatus, offered,
  api, as, useDatabase, login, officer, listStudent, student, faculty, recruiter, registerRecruiter,
  recruiterFields, lastToken, outbox, PASSWORD, PDF
};
