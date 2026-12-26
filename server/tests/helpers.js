process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-1234';
process.env.APP_URL = 'http://localhost:4200';
process.env.EMAIL_TOKEN_HOURS = '24';
process.env.MAX_UPLOAD_MB = '1';
// The laptop's time zone must never matter, so the tests run in a distant one.
process.env.TZ = 'America/Los_Angeles';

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
const { today, addDays } = require('../src/services/dateService');
const { connectDatabase } = require('../src/config/database');
const { hashPassword } = require('../src/services/authService');
const { outbox } = require('../src/services/emailService');
const User = require('../src/models/User');
const EligibleStudent = require('../src/models/EligibleStudent');

const app = createApp();
const api = request(app);
const PASSWORD = 'Correct-horse-1';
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
    registrationNo: 'FA23-BCS-001', name: 'Test Student', email: 'student@uni.example',
    program: 'BSCS', completedSemesters: 6, cgpa: 3.1, ...overrides
  });

async function student(overrides = {}) {
  const listed = await listStudent(overrides);
  await api.post('/api/auth/register/student')
    .send({ registrationNo: listed.registrationNo, email: listed.email, password: PASSWORD }).expect(201);
  await api.post('/api/auth/verify-email').send({ token: lastToken() }).expect(200);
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
  await api.post('/api/auth/verify-email').send({ token: lastToken() }).expect(200);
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
  const token = await student({ registrationNo: `FA23-BCS-00${n}`, name: `Student ${n}`, email: `student${n}@uni.example` });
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

module.exports = {
  approvedRecruiter, vacancyFields, vacancy, readyStudent, offerFields, apply, setStatus, offered,
  api, as, useDatabase, login, officer, listStudent, student, faculty, recruiter, registerRecruiter,
  recruiterFields, lastToken, outbox, PASSWORD, PDF
};
