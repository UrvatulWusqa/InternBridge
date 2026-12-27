const { test, describe, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const { company: criteria } = require('../src/config/marking');
const { resultOf } = require('../src/services/markingService');
const { addDays } = require('../src/services/dateService');

const { api, as, goTo } = h;
h.useDatabase();
afterEach(h.resetClock);

/** Ten ratings that add up to a total from 10 to 40. */
const ratings = (total) => {
  let left = total - criteria.length;
  return Object.fromEntries(criteria.map(({ key }) => { const extra = Math.min(3, left); left -= extra; return [key, 1 + extra]; }));
};
const evaluate = (i, token, scores, more = {}) => api.post(`${i.url}/evaluations`).set(as(token)).send({ scores, confirmed: true, ...more });
const get = async (token, i) => (await api.get(i.url).set(as(token)).expect(200)).body.data;

// All work is submitted and the internship is under evaluation.
async function ended() {
  const i = await h.running();
  await api.post(`${i.url}/logs`).set(as(i.student)).send({ week: 1, tasks: 'Work', hours: 40 }).expect(201);
  await api.post(`${i.url}/documents`).set(as(i.student)).send({
    type: 'proposal',
    content: { careerGoal: 'a', learningObjectives: 'b', tasks: 'c', activities: ['Coding'], tools: 'd', deliverables: 'e', coursework: 'f' }
  }).expect(200);
  goTo(addDays(i.end, 1));
  await api.post(`${i.url}/final-report`).set(as(i.student)).attach('file', h.PDF, 'r.pdf').expect(200);
  await api.post(`${i.url}/documents`).set(as(i.student)).send({ type: 'summary', content: { evaluation: 'a', relevance: 'b', suggestions: 'c' } }).expect(200);
  return i;
}

test('the total is not rounded', () => {
  assert.deepEqual(resultOf({ company: 34, faculty: 33, office: 17 }), { company: 34, faculty: 33, office: 17, total: 84, status: 'Passed' });
  assert.equal(resultOf({ company: 26, faculty: 24, office: 10 }).status, 'Passed');
  assert.equal(resultOf({ company: 26, faculty: 23.5, office: 10 }).status, 'Failed');
});

describe('marks', () => {
  for (const [company, faculty, office, total, status] of [
    [34, [17, 16], [4, 4, 9], 84, 'Passed'],
    [26, [12, 12], [2.5, 2.5, 5], 60, 'Passed'],
    [26, [12, 11.5], [2.5, 2.5, 5], 59.5, 'Failed']
  ]) {
    test(`${total} marks: ${status}`, async () => {
      const i = await ended();
      await evaluate(i, i.recruiter, ratings(company), { comments: 'Careful work' }).expect(200);
      await evaluate(i, i.faculty, { finalReport: faculty[0], logsAndProgress: faculty[1] }).expect(200);
      const hidden = await get(i.student, i);
      assert.deepEqual([hidden.status, hidden.evaluations, hidden.result], ['Under evaluation', {}, undefined]);
      const res = await evaluate(i, i.officer, { proposal: office[0], weeklyLogs: office[1], finalReport: office[2] }).expect(200);
      assert.deepEqual([res.body.data.status, res.body.data.result.total], [status, total]);
      const shown = await get(i.student, i);
      assert.deepEqual([shown.result.company, shown.result.total, shown.evaluations.company.comments], [company, total, 'Careful work']);
      assert.equal(h.outbox.at(-1).subject, 'Your internship result is ready');
    });
  }

  test('each person sees only their own marks, and the officer sees all', async () => {
    const i = await ended();
    await evaluate(i, i.recruiter, ratings(30)).expect(200);
    await evaluate(i, i.faculty, { finalReport: 15, logsAndProgress: 15 }).expect(200);
    assert.deepEqual(Object.keys((await get(i.recruiter, i)).evaluations), ['company']);
    assert.deepEqual(Object.keys((await get(i.faculty, i)).evaluations), ['faculty']);
    const { evaluations } = await get(i.officer, i);
    assert.deepEqual([evaluations.company.total, evaluations.faculty.total, evaluations.office.submitted], [30, 30, false]);
    await evaluate(i, i.officer, { proposal: 5, weeklyLogs: 5, finalReport: 10 }).expect(200);

    // The company does not learn the result, in the page or in the list.
    const list = (await api.get('/api/internships').set(as(i.recruiter)).expect(200)).body.data;
    for (const view of [await get(i.recruiter, i), list[0]]) {
      assert.equal(view.status, 'Completed');
      assert.doesNotMatch(JSON.stringify(view), /Passed|Failed|"result"/);
    }
    assert.equal((await get(i.faculty, i)).result, undefined);
  });

  test('nobody can enter the marks of someone else', async () => {
    const i = await ended();
    for (const type of ['faculty', 'office']) await evaluate(i, i.recruiter, ratings(30), { type }).expect(403);
    await evaluate(i, i.faculty, { finalReport: 1, logsAndProgress: 1 }, { type: 'company' }).expect(403);
    await evaluate(i, i.student, ratings(40)).expect(403);
    await evaluate(i, await h.faculty(i.officer, 'other@uni.example'), { finalReport: 1, logsAndProgress: 1 }).expect(404);
  });

  test('marks outside the limits, missing marks and quarter marks are refused', async () => {
    const i = await ended();
    const bad = await evaluate(i, i.faculty, { finalReport: 20.5, logsAndProgress: 10 }).expect(400);
    assert.ok(bad.body.error.fields['scores.finalReport']);
    for (const value of [-1, 10.25, '10', null, undefined]) await evaluate(i, i.faculty, { finalReport: value, logsAndProgress: 10 }).expect(400);
    await evaluate(i, i.officer, { proposal: 5.5, weeklyLogs: 5, finalReport: 10 }).expect(400);
    await evaluate(i, i.recruiter, { ...ratings(30), creativity: 5 }).expect(400);
    await evaluate(i, i.recruiter, { ...ratings(30), creativity: 2.5 }).expect(400);
    await evaluate(i, i.recruiter, ratings(30), { confirmed: false }).expect(400);
  });

  test('a draft can change, but submitted marks are locked', async () => {
    const i = await ended();
    await evaluate(i, i.faculty, { finalReport: 10 }, { draft: true }).expect(200);
    assert.deepEqual((await get(i.officer, i)).evaluations.faculty.scores, undefined);
    // Two clicks at the same moment save the marks once.
    const both = await Promise.all([12, 13].map((n) => evaluate(i, i.faculty, { finalReport: n, logsAndProgress: 10 })));
    assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
    await evaluate(i, i.faculty, { finalReport: 20, logsAndProgress: 20 }).expect(409);
    await evaluate(i, i.faculty, { finalReport: 20, logsAndProgress: 20 }, { draft: true }).expect(409);
  });

  test('work that was never submitted gets 0', async () => {
    const i = await h.running();
    goTo(addDays(i.end, 8));
    await api.patch(`${i.url}/status`).set(as(i.officer)).send({ status: 'Under evaluation' }).expect(200);
    const res = await evaluate(i, i.officer, { proposal: 1, weeklyLogs: 0, finalReport: 1 }).expect(400);
    assert.deepEqual(Object.keys(res.body.error.fields), ['scores.proposal', 'scores.finalReport']);
    await evaluate(i, i.officer, { proposal: 0, weeklyLogs: 0, finalReport: 0 }).expect(200);
  });

  test('the company evaluates only after the end, also late', async () => {
    const i = await h.running();
    goTo(i.end);
    await evaluate(i, i.recruiter, ratings(30)).expect(409);
    goTo(addDays(i.end, 8));
    assert.equal((await get(i.officer, i)).evaluations.company.overdue, true);
    await evaluate(i, i.faculty, { finalReport: 0, logsAndProgress: 0 }).expect(409);
    await evaluate(i, i.recruiter, ratings(30)).expect(200);
    await api.post(`${i.url}/reminder`).set(as(i.officer)).expect(409);
  });
});

test('starting the evaluation keeps every document and log, and both markers can open them', async () => {
  const i = await h.running();
  await api.post(`${i.url}/logs`).set(as(i.student)).send({ week: 1, tasks: 'First week', hours: 40 }).expect(201);
  goTo(addDays(i.end, 10)); // The report comes late, and the reflective summary never comes.
  await api.post(`${i.url}/final-report`).set(as(i.student)).attach('file', h.PDF, 'r.pdf').expect(200);
  const submitted = ({ documents, logs }) => [...documents, ...logs].filter((item) => item.submittedAt);
  const before = submitted(await get(i.officer, i));
  assert.equal(before.length, 2);
  const db = require('mongoose').connection.db;
  const stored = () => Promise.all(['documents', 'weeklylogs', 'files.files'].map((name) => db.collection(name).countDocuments()));
  const counts = await stored();

  await api.patch(`${i.url}/status`).set(as(i.officer)).send({ status: 'Under evaluation' }).expect(200);
  assert.deepEqual(await stored(), counts);
  for (const token of [i.officer, i.faculty]) {
    const after = await get(token, i);
    assert.equal(after.status, 'Under evaluation');
    assert.deepEqual(submitted(after), before);
    assert.equal(after.logs[0].tasks, 'First week');
    const report = after.documents.find((d) => d.type === 'finalReport');
    assert.equal(report.late, true);
    await api.get(`/api/files/${report.file}`).set(as(token)).expect(200);
  }
  const { file } = before.find((d) => d.type === 'finalReport');
  const stranger = await h.faculty(i.officer, 'stranger@uni.example');
  await api.get(i.url).set(as(stranger)).expect(404);
  await api.get(`/api/files/${file}`).set(as(stranger)).expect(404);
  await api.get(`/api/files/${file}`).set(as(i.recruiter)).expect(404);
});
