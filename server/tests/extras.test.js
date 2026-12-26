const { test, describe, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const { matchSkills, fitsField } = require('../src/services/matchService');
const { termOf } = require('../src/services/statsService');
const { today, addDays } = require('../src/services/dateService');
const Interview = require('../src/models/Interview');

const { api, as } = h;
h.useDatabase();
afterEach(h.resetClock);
const data = async (request, status = 200) => (await request.expect(status)).body.data;

test('4 of 5 required skills gives 80%, in any case', () => {
  assert.deepEqual(matchSkills(['ANGULAR', 'git ', 'Node.js', 'TypeScript'], ['Angular', 'TypeScript', 'Node.js', 'MongoDB', 'Git']), { score: 80, missing: ['MongoDB'] });
  assert.equal(matchSkills(['Git'], []), null);
  assert.equal(matchSkills([], ['Git']).score, 0);
  assert.equal(fitsField(['testing'], 'Software testing'), true);
  assert.equal(fitsField(['Databases'], 'Software testing'), false);
});

test('terms follow the start date', () => {
  assert.deepEqual(['2026-12-31', '2027-01-01', '2027-06-01', '2027-08-31'].map(termOf), ['Fall 2026', 'Spring 2027', 'Summer 2027', 'Summer 2027']);
});

test('vacancies can be sorted by match, and the company sees the match', async () => {
  const { token } = await h.approvedRecruiter(await h.officer());
  await h.vacancy(token, { title: 'None', requiredSkills: ['COBOL'], deadline: addDays(today(), 1) });
  const half = await h.vacancy(token, { title: 'Half' }); // Angular and Git; the student has Angular.
  const student = await h.readyStudent();
  const list = await data(api.get('/api/vacancies?sort=match').set(as(student)));
  assert.deepEqual(list.map((v) => [v.title, v.match.score]), [['Half', 50], ['None', 0]]);
  await h.apply(student, half._id);
  assert.deepEqual((await data(api.get('/api/applications').set(as(token))))[0].match, { score: 50, missing: ['Git'] });
});

describe('interviews', () => {
  const day = addDays(today(), 3);
  const plan = (token, application, start, end, more = {}) =>
    api.post('/api/interviews').set(as(token)).send({ application, date: day, start, end, mode: 'Video call', locationOrLink: 'https://meet.example/1', ...more });
  async function shortlisted(count, seats = 3) {
    const officer = await h.officer();
    const { token } = await h.approvedRecruiter(officer);
    const { _id } = await h.vacancy(token, { seats });
    const people = [];
    for (let n = 1; n <= count; n += 1) {
      const student = await h.readyStudent(n);
      const { id } = await h.apply(student, _id);
      await h.setStatus(token, id, 'Shortlisted').expect(200);
      people.push({ student, id });
    }
    return { officer, token, people };
  }

  test('overlaps are refused and back-to-back is allowed', async () => {
    const { token, people: [a, b] } = await shortlisted(2);
    await plan(token, a.id, '10:30', '11:00').expect(201);
    const res = await plan(token, b.id, '10:45', '11:15').expect(409);
    assert.match(res.body.error.fields.start, /10:30 to 11:00\. Choose 11:00 or later/);
    await plan(token, b.id, '10:00', '11:30').expect(409);
    await plan(token, b.id, '11:00', '11:30').expect(201);
    const [application] = await data(api.get('/api/applications').set(as(a.student)));
    assert.equal(application.status, 'Interview');
    assert.equal(h.outbox.at(-1).subject, 'Interview scheduled: Web Intern');
  });

  test('a student cannot have two interviews at once, and the company does not learn where', async () => {
    const { officer, token, people: [a] } = await shortlisted(1);
    const other = await h.approvedRecruiter(officer, { email: 'hr@other.example', registrationNo: '7654321', companyName: 'Secret Rival' });
    const { id } = await h.apply(a.student, (await h.vacancy(other.token))._id);
    await h.setStatus(other.token, id, 'Shortlisted').expect(200);
    await plan(other.token, id, '10:00', '11:00').expect(201);
    const res = await plan(token, a.id, '10:30', '11:30').expect(409);
    assert.doesNotMatch(JSON.stringify(res.body), /Secret|10:00/);
  });

  test('two requests at the same moment cannot both take the time', async () => {
    const { token, people } = await shortlisted(2);
    const results = await Promise.all(people.map((p) => plan(token, p.id, '10:00', '10:30')));
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  });

  test('moving, cancelling and rejecting', async () => {
    const { token, people: [a, b] } = await shortlisted(2);
    const first = await data(plan(token, a.id, '10:00', '10:30'), 201);
    await plan(token, a.id, '12:00', '12:30').expect(409); // One at a time.
    const change = (id, body) => api.patch(`/api/interviews/${id}`).set(as(token)).send(body);
    const times = { date: day, mode: 'In person', locationOrLink: 'Office 4' };
    // It may overlap its own old time.
    assert.equal((await data(change(first.id, { ...times, start: '10:15', end: '10:45' }))).start, '10:15');
    await change(first.id, { status: 'Cancelled' }).expect(200);
    await change(first.id, { status: 'Cancelled' }).expect(409);
    await plan(token, b.id, '10:15', '10:45').expect(201);
    await h.setStatus(token, b.id, 'Rejected').expect(200);
    assert.equal(await Interview.countDocuments({ status: 'Scheduled' }), 0);
    assert.equal((await data(api.get('/api/interviews').set(as(b.student)))).length, 0);
  });

  test('wrong times and other companies are refused', async () => {
    const { officer, token, people: [a] } = await shortlisted(1);
    await plan(token, a.id, '11:00', '10:00').expect(400);
    await plan(token, a.id, '25:00', '26:00').expect(400);
    await plan(token, a.id, '10:00', '11:00', { date: addDays(today(), -1) }).expect(400);
    const other = await h.approvedRecruiter(officer, { email: 'hr@other.example', registrationNo: '7654321', companyName: 'Other' });
    await plan(other.token, a.id, '10:00', '11:00').expect(404);
    const { id } = await data(plan(token, a.id, '10:00', '11:00'), 201);
    await api.patch(`/api/interviews/${id}`).set(as(other.token)).send({ status: 'Cancelled' }).expect(404);
  });
});

test('notifications are private and can be read', async () => {
  const i = await h.running();
  const list = (token) => data(api.get('/api/notifications').set(as(token)));
  const mine = await list(i.student);
  const messages = mine.items.map((n) => n.message);
  for (const text of [/shortlisted you/, /sent you an offer/, /placement was approved/, /has started/]) assert.ok(messages.some((m) => text.test(m)), String(text));
  assert.ok((await list(i.recruiter)).items.some((n) => /accepted your offer/.test(n.message)));
  assert.ok((await list(i.faculty)).items.some((n) => /new intern/.test(n.message)));
  const read = (token) => api.patch(`/api/notifications/${mine.items[0].id}/read`).set(as(token));
  await read(i.faculty).expect(404);
  assert.equal((await data(read(i.student))).unread, mine.unread - 1);
  assert.equal((await data(api.patch('/api/notifications/read').set(as(i.student)))).unread, 0);
});

test('statistics count approved placements with their current status', async () => {
  const i = await h.running();
  const stats = (query = '') => data(api.get(`/api/stats/overview${query}`).set(as(i.officer)));
  const all = await stats();
  assert.deepEqual([all.total, all.byStatus, all.byMode, all.byCompany],
    [1, [{ label: 'Active', count: 1 }], [{ label: 'On-site', count: 1 }], [{ label: 'Invented Soft', count: 1 }]]);
  assert.equal((await stats(`?term=${termOf(i.start)}`)).total, 1);
  h.goTo(addDays(i.end, 1));
  assert.equal((await stats()).byStatus[0].label, 'Documents due');
});

test('supervisors with fitting expertise come first, and full ones are left out', async () => {
  const officer = await h.officer();
  const { token } = await h.approvedRecruiter(officer);
  const student = await h.readyStudent(); // Prefers web development.
  await h.setStatus(student, await h.offered(student, token, (await h.vacancy(token))._id), 'Accepted').expect(200);
  const FacultyProfile = require('../src/models/FacultyProfile');
  for (const [name, expertise, maxInterns] of [['aa', ['Databases'], 5], ['bb', ['web development'], 5], ['cc', ['Web development'], 0]]) {
    await h.faculty(officer, `${name}@uni.example`);
    await FacultyProfile.updateOne({ designation: 'Lecturer', name: 'Test Faculty' }, { $set: { name, expertise, maxInterns } });
  }
  const { id } = (await data(api.get('/api/internships').set(as(officer))))[0];
  const list = await data(api.get(`/api/faculty?internship=${id}`).set(as(officer)));
  assert.deepEqual(list.map((s) => [s.name, s.match]), [['bb', true], ['aa', false]]);
});

describe('password reset', () => {
  const forgot = (email) => api.post('/api/auth/forgot-password').send({ email });
  const reset = (token, password = 'a-new-password') => api.post('/api/auth/reset-password').send({ token, password });
  /** The email is sent after the reply, so that the reply time reveals nothing. */
  async function resetToken(before) {
    for (let n = 0; n < 50 && h.outbox.length === before; n += 1) await new Promise((done) => setTimeout(done, 20));
    return new URL(h.outbox.at(-1).link).searchParams.get('token');
  }

  test('the link works once, ends old logins, and unknown emails get the same answer', async () => {
    const old = await h.officer();
    const before = h.outbox.length;
    const known = await forgot('officer@test.example').expect(200);
    const token = await resetToken(before);
    assert.deepEqual((await forgot('nobody@test.example').expect(200)).body, known.body);
    await reset(token, 'short').expect(400);
    await new Promise((done) => setTimeout(done, 1100)); // A login keeps its time in whole seconds.
    await reset(token).expect(200);
    await reset(token).expect(400);
    await api.get('/api/auth/me').set(as(old)).expect(401);
    await api.post('/api/auth/login').send({ email: 'officer@test.example', password: h.PASSWORD }).expect(401);
    const login = await data(api.post('/api/auth/login').send({ email: 'officer@test.example', password: 'a-new-password' }));
    await api.get('/api/auth/me').set(as(login.token)).expect(200);
    assert.equal(h.outbox.length, before + 1);
  });

  test('a link for something else cannot reset a password', async () => {
    const officer = await h.officer();
    await api.post('/api/invitations').set(as(officer)).send({ email: 'f@uni.example', name: 'F' }).expect(201);
    await reset(h.lastToken()).expect(400);
  });
});
