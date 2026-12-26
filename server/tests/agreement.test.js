const { test, describe, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const Internship = require('../src/models/Internship');
const User = require('../src/models/User');
const { clock, today, addDays } = require('../src/services/dateService');

const { api, as } = h;
h.useDatabase();
const realNow = clock.now;
afterEach(() => { clock.now = realNow; });

const accept = (token, id, body = {}) => api.post(`/api/internships/${id}/agreement/accept`).set(as(token)).send(body);
const forms = (token, id, body) => api.patch(`/api/internships/${id}/office-checks`).set(as(token)).send(body);
const statusOf = async (token, id) => (await api.get(`/api/internships/${id}`).set(as(token)).expect(200)).body.data.status;
/** Moves the clock of the server to noon in Pakistan on another day. */
const goTo = (day) => { clock.now = () => Date.parse(`${day}T12:00:00+05:00`); };

// An approved placement with a supervisor. It starts in 7 days and lasts 42.
async function awaiting({ isSummer = false } = {}) {
  const officer = await h.officer();
  const recruiter = await h.approvedRecruiter(officer);
  const { _id } = await h.vacancy(recruiter.token);
  const student = await h.readyStudent();
  await h.setStatus(student, await h.offered(student, recruiter.token, _id), 'Accepted').expect(200);
  const faculty = await h.faculty(officer);
  const id = String((await Internship.findOne())._id);
  const facultySupervisor = String((await User.findOne({ role: 'faculty' }))._id);
  await api.post(`/api/internships/${id}/review`).set(as(officer)).send({ decision: 'Approve', facultySupervisor, isSummer }).expect(200);
  return { officer, recruiter: recruiter.token, student, faculty, id };
}

describe('agreement and start', () => {
  test('starts only with all three acceptances, both forms and the start date', async () => {
    const { officer, student, faculty, id } = await awaiting();
    const start = addDays(today(), 7);
    goTo(start);
    await accept(student, id).expect(200);
    await accept(faculty, id).expect(200);
    await forms(officer, id, { consentReceived: true, registrationReceived: true }).expect(200);
    assert.equal(await statusOf(student, id), 'Awaiting agreement');
    goTo(addDays(start, -1));
    const { agreement } = (await accept(officer, id).expect(200)).body.data;
    assert.deepEqual([agreement.student.name, agreement.faculty.name, agreement.officer.name], ['Student 1', 'Test Faculty', 'Internship Office']);
    assert.equal(await statusOf(student, id), 'Awaiting agreement');
    goTo(start);
    assert.equal(await statusOf(student, id), 'Active');
    await forms(officer, id, { consentReceived: false }).expect(409);
  });

  test('one missing paper form keeps the internship from starting', async () => {
    const { officer, student, faculty, id } = await awaiting();
    for (const token of [student, faculty, officer]) await accept(token, id).expect(200);
    await forms(officer, id, { consentReceived: true }).expect(200);
    goTo(addDays(today(), 10));
    assert.equal(await statusOf(student, id), 'Awaiting agreement');
    // The last form arrives after the start date, so it starts at once with its original dates.
    const { status, startDate } = (await forms(officer, id, { registrationReceived: true }).expect(200)).body.data;
    assert.equal(status, 'Active');
    assert.ok(startDate < today());
  });

  test('documents become due on the day after the end date', async () => {
    const { officer, student, faculty, id } = await awaiting();
    for (const token of [student, faculty, officer]) await accept(token, id).expect(200);
    await forms(officer, id, { consentReceived: true, registrationReceived: true }).expect(200);
    const end = addDays(today(), 7 + 41);
    goTo(end);
    // Several pages can load at the same moment.
    assert.deepEqual(await Promise.all([statusOf(student, id), statusOf(officer, id), statusOf(faculty, id)]), ['Active', 'Active', 'Active']);
    goTo(addDays(end, 1));
    const list = (await api.get('/api/internships?status=Documents due').set(as(officer)).expect(200)).body.data;
    assert.equal(list.length, 1);
    assert.deepEqual((await Internship.findById(id)).statusHistory.map((s) => s.to).slice(-2), ['Active', 'Documents due']);
  });

  test('a summer internship needs the declaration of the student', async () => {
    const { student, faculty, id } = await awaiting({ isSummer: true });
    const res = await accept(student, id).expect(400);
    assert.ok(res.body.error.fields.notEnrolled);
    await accept(student, id, { notEnrolled: 'yes' }).expect(400);
    await accept(student, id, { notEnrolled: true }).expect(200);
    await accept(faculty, id).expect(200);
  });

  test('nobody accepts twice, for someone else, or for the company', async () => {
    const { officer, recruiter, student, id } = await awaiting();
    await accept(student, id).expect(200);
    await accept(student, id).expect(409);
    await accept(recruiter, id).expect(403);
    await accept(await h.readyStudent(2), id).expect(404);
    await accept(await h.faculty(officer, 'other@uni.example'), id).expect(404);
  });

  test('a new supervisor has to accept again', async () => {
    const { officer, faculty, id } = await awaiting();
    await accept(faculty, id).expect(200);
    const other = await h.faculty(officer, 'other@uni.example');
    const facultySupervisor = String((await User.findOne({ email: 'other@uni.example' }))._id);
    const res = await api.patch(`/api/internships/${id}/supervisor`).set(as(officer)).send({ facultySupervisor }).expect(200);
    assert.equal(res.body.data.agreement.faculty, undefined);
    await accept(faculty, id).expect(404);
    await accept(other, id).expect(200);
  });
});
