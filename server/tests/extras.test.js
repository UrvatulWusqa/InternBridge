const { test, describe, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const { matchSkills, fitsField } = require('../src/services/matchService');
const { termOf } = require('../src/services/statsService');
const { today, addDays } = require('../src/services/dateService');
const Interview = require('../src/models/Interview');
const marking = require('../src/config/marking');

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
    api.post('/api/interviews').set(as(token)).send({ application, date: day, start, end, mode: 'Video call', locationOrLink: 'https://meet.google.com/abc-defg-hij', ...more });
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
    assert.match(res.body.error.fields.start, /10:30 am to 11:00 am\. Choose 11:00 am or later/);
    await plan(token, b.id, '10:00', '11:30').expect(409);
    await plan(token, b.id, '11:00', '11:30').expect(201);
    const [application] = await data(api.get('/api/applications').set(as(a.student)));
    assert.equal(application.status, 'Interview');
    assert.equal(h.outbox.at(-1).subject, 'Interview scheduled: Web Intern');
  });

  test('a meeting link and an address are checked', async () => {
    const { token, people: [a] } = await shortlisted(1);
    const refused = {
      'Video call': ['x', 'https://meet.example/1', 'https://meet.google.com/', 'https://meet.google.com/new', 'https://meet.google.com.evil.example/abc-defg-hij',
        'https://meet.google.com@evil.example/abc-defg-hij', 'https://evil.example/?u=https://zoom.us/j/1234567890', 'https://zoom.us/j/12', 'javascript:alert(1)',
        'Join https://zoom.us/j/1234567890', 'Office 4, Blue Area, Islamabad'],
      'In person': ['x', 'Office 4', 'Islamabad, Pakistan', 'aaaaaa, aaaaaa, aaaaaa', 'Office 4, Blue Area, 12345', 'https://zoom.us/j/1234567890, Blue Area, Islamabad']
    };
    for (const [mode, places] of Object.entries(refused)) {
      for (const locationOrLink of places) {
        const res = await plan(token, a.id, '10:00', '10:30', { mode, locationOrLink });
        assert.equal(res.status, 400, `${mode}: ${locationOrLink}`);
        assert.ok(res.body.error.fields.locationOrLink);
      }
    }
    const { id, locationOrLink } = await data(plan(token, a.id, '10:00', '10:30', { locationOrLink: ' meet.google.com/abc-defg-hij ' }), 201);
    assert.equal(locationOrLink, 'https://meet.google.com/abc-defg-hij');
    for (const [mode, place] of [['Video call', 'https://us05web.zoom.us/j/81234567890?pwd=abc'], ['Video call', 'https://teams.microsoft.com/l/meetup-join/19%3ameeting_x/0?context=1'],
      ['Video call', 'https://teams.live.com/meet/9312345678901?p=x'], ['Video call', 'https://company.webex.com/meet/hr'],
      ['In person', 'Arfa Software Technology Park, Ferozepur Road, Lahore'], ['In person', 'Plot 5, I-9/3, Islamabad 44000']]) {
      const body = { date: day, start: '10:00', end: '10:30', mode, locationOrLink: place };
      assert.equal((await data(api.patch(`/api/interviews/${id}`).set(as(token)).send(body))).locationOrLink, place);
    }
  });

  test('a student cannot have two interviews at once, and the company does not learn where', async () => {
    const { officer, token, people: [a] } = await shortlisted(1);
    const other = await h.approvedRecruiter(officer, { email: 'hr@other.example', registrationNo: '7654321', companyName: 'Secret Rival' });
    const { id } = await h.apply(a.student, (await h.vacancy(other.token))._id);
    await h.setStatus(other.token, id, 'Shortlisted').expect(200);
    await plan(other.token, id, '10:00', '11:00').expect(201);
    const res = await plan(token, a.id, '10:30', '11:30').expect(409);
    assert.doesNotMatch(JSON.stringify(res.body), /Secret|10:00|11:00/);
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
    const times = { date: day, mode: 'In person', locationOrLink: 'Office 4, Blue Area, Islamabad' };
    // It may overlap its own old time.
    assert.equal((await data(change(first.id, { ...times, start: '10:15', end: '10:45' }))).start, '10:15');
    await change(first.id, { status: 'Cancelled' }).expect(200);
    await change(first.id, { status: 'Cancelled' }).expect(409);
    await plan(token, b.id, '10:15', '10:45').expect(201);
    await h.setStatus(token, b.id, 'Rejected').expect(200);
    assert.equal(await Interview.countDocuments({ status: 'Scheduled' }), 0);
    assert.equal((await data(api.get('/api/interviews').set(as(b.student)))).length, 0);
  });

  test('a message with an old time is marked, and only the current time stays active', async () => {
    const { token, people: [a, b] } = await shortlisted(2);
    const shown = async (student) => (await data(api.get('/api/notifications').set(as(student)))).items
      .filter((n) => /your interview for/.test(n.message)).map((n) => [/ (\w+) your interview/.exec(n.message)[1], /, (.+) \(/.exec(n.message)[1], n.outdated]);
    const change = (id, body) => api.patch(`/api/interviews/${id}`).set(as(token)).send(body).expect(200);
    const place = { mode: 'Video call', locationOrLink: 'https://zoom.us/j/1234567890' };
    const first = await data(plan(token, a.id, '11:30', '12:15'), 201);
    assert.deepEqual(await shown(a.student), [['scheduled', '11:30 am to 12:15 pm', undefined]]);
    await change(first.id, { ...place, date: day, start: '14:00', end: '14:30' });
    assert.match(h.outbox.at(-1).text, /2:00 pm to 2:30 pm/);
    assert.deepEqual(await shown(a.student), [['moved', '2:00 pm to 2:30 pm', undefined], ['scheduled', '11:30 am to 12:15 pm', 'Changed']]);
    const [coming] = await data(api.get('/api/interviews').set(as(a.student)));
    assert.deepEqual([coming.companyName, coming.vacancyTitle, coming.start, coming.locationOrLink], ['Invented Soft', 'Web Intern', '14:00', place.locationOrLink]);
    await change(first.id, { status: 'Cancelled' });
    assert.deepEqual((await shown(a.student)).map((n) => n[2]), [undefined, 'Cancelled', 'Cancelled']);
    assert.deepEqual(await data(api.get('/api/interviews').set(as(a.student))), []);

    // A rejection cancels the interview without its own message about the time.
    await plan(token, b.id, '00:05', '00:30').expect(201);
    assert.deepEqual(await shown(b.student), [['scheduled', '12:05 am to 12:30 am', undefined]]);
    await h.setStatus(token, b.id, 'Rejected').expect(200);
    assert.equal((await shown(b.student))[0][2], 'Cancelled');
  });

  test('messages from before this change are marked too', async () => {
    const { token, people: [a] } = await shortlisted(1);
    const { id } = await data(plan(token, a.id, '10:30', '11:00'), 201);
    await api.patch(`/api/interviews/${id}`).set(as(token)).send({ date: day, start: '14:00', end: '14:30', mode: 'Video call', locationOrLink: 'https://zoom.us/j/1234567890' }).expect(200);
    const Notification = require('../src/models/Notification');
    const twentyFour = { '10:30 am to 11:00 am': '10:30 to 11:00', '2:00 pm to 2:30 pm': '14:00 to 14:30' };
    for (const n of await Notification.find({ interview: id })) {
      const [now, old] = Object.entries(twentyFour).find(([text]) => n.message.includes(text));
      await Notification.updateOne({ _id: n._id }, { $set: { message: n.message.replace(now, old) }, $unset: { interview: 1 } });
    }
    const { items } = await data(api.get('/api/notifications').set(as(a.student)));
    assert.match(items[0].message, /moved .* 2:00 pm to 2:30 pm/);
    assert.match(items[1].message, /scheduled .* 10:30 am to 11:00 am/);
    assert.deepEqual([items[0].outdated, items[1].outdated], [undefined, 'Changed']);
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

test('the officer hears about the work of companies and faculty, but not about weekly logs or drafts', async () => {
  const i = await h.running();
  const messages = async () => (await data(api.get('/api/notifications').set(as(i.officer)))).items.map((n) => n.message);
  const before = await messages();
  for (const text of [/^Invented Soft signed up/, /^Test Faculty accepted your invitation/, /^A placement waits for your approval: .+ at Invented Soft/]) {
    assert.equal(before.filter((m) => text.test(m)).length, 1, String(text));
  }
  const { documents } = await data(h.sendFile(i, 'proposal'));
  const review = (url, body) => api.post(url).set(as(i.recruiter)).send(body).expect(200);
  const proposal = documents.find((d) => d.type === 'proposal').id;
  await review(`/api/documents/${proposal}/review`, { decision: 'Changes asked', comment: 'Add the tools' });
  await h.sendFile(i, 'proposal').expect(200);
  await review(`/api/documents/${proposal}/review`, { decision: 'Approved' });
  const { logs } = await data(h.sendLog(i, 1), 201);
  await api.post(`/api/logs/${logs[0].id}/review`).set(as(i.faculty)).send({ decision: 'Approved' }).expect(200);

  h.goTo(addDays(i.end, 1));
  const scores = Object.fromEntries(marking.company.map((c) => [c.key, 1]));
  await review(`${i.url}/evaluations`, { scores, draft: true });
  assert.ok(!(await messages()).some((m) => /submitted the marks/.test(m)));
  await review(`${i.url}/evaluations`, { scores, confirmed: true });
  await api.patch(`${i.url}/status`).set(as(i.officer)).send({ status: 'Under evaluation' }).expect(200);
  const added = (await messages()).slice(0, -before.length);
  assert.deepEqual(added.sort(), [
    'An intern is ready for your marks', 'Invented Soft approved the design proposal of Student 1',
    'Invented Soft asked for changes to the design proposal of Student 1', 'Invented Soft submitted the marks of Student 1'
  ]);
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
  const reset = (token, password = 'A-brand-new-1') => api.post('/api/auth/reset-password').send({ token, password });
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
    const login = await data(api.post('/api/auth/login').send({ email: 'officer@test.example', password: 'A-brand-new-1' }));
    await api.get('/api/auth/me').set(as(login.token)).expect(200);
    assert.equal(h.outbox.length, before + 1);
  });

  test('a link for something else cannot reset a password', async () => {
    const officer = await h.officer();
    await api.post('/api/invitations').set(as(officer)).send({ email: 'f@uni.example', name: 'F' }).expect(201);
    await reset(h.lastToken()).expect(400);
  });
});
