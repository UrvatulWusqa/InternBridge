const { test, describe, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const Document = require('../src/models/Document');
const WeeklyLog = require('../src/models/WeeklyLog');
const { addDays } = require('../src/services/dateService');

const { api, as, goTo, sendFile, sendLog } = h;
h.useDatabase();
afterEach(h.resetClock);

const PROGRESS = { workDone: 'Screens', problems: 'None', plan: 'Tests' };

const get = async (token, i) => (await api.get(i.url).set(as(token)).expect(200)).body.data;
const doc = (view, type, number = 1) => view.documents.find((d) => d.type === type && d.number === number);
const sendProgress = (i, more = {}) => api.post(`${i.url}/documents`).set(as(i.student)).send({ type: 'progress', content: PROGRESS, ...more });
const changeLog = (token, id) => api.put(`/api/logs/${id}`).set(as(token)).attach('file', h.PDF, 'again.pdf');
const review = (token, kind, id, decision, comment) => api.post(`/api/${kind}/${id}/review`).set(as(token)).send({ decision, comment });

describe('weekly logs', () => {
  test('one log a week, from the first day of that week', async () => {
    const i = await h.running();
    await sendLog(i, 1).expect(201);
    assert.equal((await sendLog(i, 1).expect(409)).body.error.code, 'DUPLICATE_LOG');
    assert.equal((await sendLog(i, 2).expect(409)).body.error.code, 'NOT_OPEN');
    await sendLog(i, 7).expect(400);
    await api.post(`${i.url}/logs`).set(as(i.student)).send({ week: 1, tasks: 'Typed', hours: 40 }).expect(400);
    await h.upload(i.student, `${i.url}/logs`, 'log.docx').field('week', '1').expect(400);
    await h.upload(i.student, `${i.url}/logs`, 'log.pdf', Buffer.from('not a pdf')).field('week', '1').expect(400);
    goTo(addDays(i.start, 7));
    await sendLog(i, 2).expect(201);
  });

  test('the due day is on time and the next day is late; the first submission decides', async () => {
    const i = await h.running();
    goTo(addDays(i.start, 7));
    const first = (await sendLog(i, 1).expect(201)).body.data.logs[0];
    assert.equal(first.late, false);
    goTo(addDays(i.start, 15));
    const view = (await sendLog(i, 2).expect(201)).body.data;
    assert.equal(view.logs[1].late, true);
    // Changing week 1 now does not make it late.
    const changed = (await changeLog(i.student, first.id).expect(200)).body.data.logs[0];
    assert.equal(changed.late, false);
    // The new file replaces the old one.
    await api.get(`/api/files/${first.file}`).set(as(i.student)).expect(404);
    await api.get(`/api/files/${changed.file}`).set(as(i.student)).expect(200);
    await api.patch(`/api/logs/${first.id}/counts`).set(as(i.officer)).send({ counts: true }).expect(409);
    const late = await api.patch(`/api/logs/${view.logs[1].id}/counts`).set(as(i.officer)).send({ counts: false }).expect(200);
    assert.equal(late.body.data.logs[1].counts, false);
  });

  test('both supervisors review separately, and changes start the review again', async () => {
    const i = await h.running();
    const { id } = (await sendLog(i, 1).expect(201)).body.data.logs[0];
    await review(i.recruiter, 'logs', id, 'Approved').expect(200);
    await review(i.recruiter, 'logs', id, 'Approved').expect(409);
    const put = () => changeLog(i.student, id);
    assert.equal((await put().expect(409)).body.error.code, 'LOCKED');
    await review(i.faculty, 'logs', id, 'Changes asked').expect(400);
    await review(i.faculty, 'logs', id, 'Changes asked', 'Add detail').expect(200);
    assert.equal(h.outbox.at(-1).to, 'fa23-bcs-001@isbstudent.comsats.edu.pk');
    const log = (await put().expect(200)).body.data.logs[0];
    assert.deepEqual([log.siteReview, log.facultyReview], [undefined, undefined]);
  });

  test('logs from before the uploads stay readable, and a file can take their place', async () => {
    const i = await h.running();
    const { id } = await WeeklyLog.create({ internship: i.id, week: 1, tasks: 'Old text', hours: 38, status: 'Draft' });
    assert.equal((await get(i.student, i)).logs[0].tasks, 'Old text');
    const seen = (await get(i.faculty, i)).logs[0]; // A draft is private.
    assert.deepEqual([seen.status, seen.id, seen.tasks], ['Not submitted', undefined, undefined]);
    await review(i.faculty, 'logs', id, 'Approved').expect(404);
    const log = (await changeLog(i.student, id).expect(200)).body.data.logs[0];
    assert.deepEqual([log.status, log.tasks, Boolean(log.file)], ['Submitted', 'Old text', true]);
  });
});

describe('documents', () => {
  test('only the site supervisor accepts the proposal, and only faculty review progress reports', async () => {
    const i = await h.running();
    await api.post(`${i.url}/documents`).set(as(i.student)).send({ type: 'proposal', content: {} }).expect(400); // No longer an online form
    await sendFile(i, 'progress').expect(404);
    const proposal = doc((await sendFile(i, 'proposal').expect(200)).body.data, 'proposal');
    await review(i.faculty, 'documents', proposal.id, 'Approved').expect(403);
    await review(i.recruiter, 'documents', proposal.id, 'Approved').expect(200);
    assert.equal((await sendFile(i, 'proposal').expect(409)).body.error.code, 'LOCKED');

    // The refused upload left the accepted file in place.
    await api.get(`/api/files/${proposal.file}`).set(as(i.recruiter)).expect(200);

    const progress = doc((await sendProgress(i).expect(200)).body.data, 'progress');
    await sendProgress(i, { number: 2 }).expect(409);
    await sendProgress(i, { number: 3 }).expect(400);
    await review(i.recruiter, 'documents', progress.id, 'Approved').expect(403);
    await review(i.faculty, 'documents', progress.id, 'Changes asked', 'Explain').expect(200);
    const again = doc((await sendProgress(i).expect(200)).body.data, 'progress');
    assert.deepEqual([again.status, again.review], ['Submitted', undefined]);
  });

  test('a draft progress report may be incomplete', async () => {
    const i = await h.running();
    const saved = doc((await sendProgress(i, { content: { workDone: 'Testing' }, draft: true }).expect(200)).body.data, 'progress');
    assert.deepEqual([saved.status, saved.content.workDone], ['Draft', 'Testing']);
    assert.equal(doc(await get(i.faculty, i), 'progress').status, 'Not submitted');
  });

  test('the company sees the proposal, but not the reports', async () => {
    const i = await h.running();
    await sendProgress(i).expect(200);
    assert.deepEqual((await get(i.recruiter, i)).documents.map((d) => d.type), ['proposal']);
    const own = [doc((await sendFile(i, 'proposal').expect(200)).body.data, 'proposal'), (await sendLog(i, 1).expect(201)).body.data.logs[0]];
    const { token: other } = await h.approvedRecruiter(i.officer, { email: 'hr@other.example', registrationNo: '7654321', companyName: 'Other' });
    for (const { file } of own) {
      for (const token of [i.recruiter, i.faculty, i.officer]) await api.get(`/api/files/${file}`).set(as(token)).expect(200);
      for (const token of [other, await h.faculty(i.officer, `f${file}@uni.example`)]) await api.get(`/api/files/${file}`).set(as(token)).expect(404);
    }
  });

  test('other people cannot open or review the work', async () => {
    const i = await h.running();
    const log = (await sendLog(i, 1).expect(201)).body.data.logs[0];
    const otherFaculty = await h.faculty(i.officer, 'other@uni.example');
    const { token: otherCompany } = await h.approvedRecruiter(i.officer, { email: 'hr@other.example', registrationNo: '7654321', companyName: 'Other' });
    for (const token of [otherFaculty, otherCompany]) {
      await api.get(i.url).set(as(token)).expect(404);
      await review(token, 'logs', log.id, 'Approved').expect(404);
    }
    const otherStudent = await h.readyStudent(2);
    await sendFile(i, 'proposal', otherStudent).expect(404);
    await changeLog(otherStudent, log.id).expect(404);
    await api.get(`/api/files/${log.file}`).set(as(otherStudent)).expect(404);
  });

  test('nothing can be submitted before the start', async () => {
    const officer = await h.officer();
    const { token } = await h.approvedRecruiter(officer);
    const { _id } = await h.vacancy(token);
    const student = await h.readyStudent();
    await h.setStatus(student, await h.offered(student, token, _id), 'Accepted').expect(200);
    const { id } = (await api.get('/api/internships').set(as(student))).body.data[0];
    await sendLog({ url: `/api/internships/${id}` }, 1, student).expect(409);
    await sendFile({ url: `/api/internships/${id}` }, 'proposal', student).expect(409);
  });
});

describe('the end of an internship', () => {
  test('the final documents open 7 days before the end and start the evaluation after it', async () => {
    const i = await h.running();
    goTo(addDays(i.end, -7));
    assert.equal((await sendFile(i, 'finalReport').expect(409)).body.error.code, 'NOT_OPEN');
    goTo(addDays(i.end, -6));
    await h.upload(i.student, `${i.url}/uploads/finalReport`, 'report.pdf', Buffer.from('not a pdf')).expect(400);
    const first = doc((await sendFile(i, 'finalReport').expect(200)).body.data, 'finalReport');
    const second = doc((await sendFile(i, 'finalReport').expect(200)).body.data, 'finalReport');
    await api.get(`/api/files/${first.file}`).set(as(i.student)).expect(404);
    for (const token of [i.student, i.faculty, i.officer]) await api.get(`/api/files/${second.file}`).set(as(token)).expect(200);
    await api.get(`/api/files/${second.file}`).set(as(i.recruiter)).expect(404);
    await api.get(`/api/files/${second.file}`).set(as(await h.readyStudent(2))).expect(404);
    const view = (await sendFile(i, 'summary').expect(200)).body.data;
    assert.equal(view.status, 'Active');
    goTo(addDays(i.end, 1));
    assert.equal((await get(i.officer, i)).status, 'Under evaluation');
    await sendFile(i, 'finalReport').expect(409);
    await sendLog(i, 6).expect(409);
  });

  test('the company is asked once to evaluate', async () => {
    const i = await h.running();
    goTo(addDays(i.end, 1));
    await Promise.all([get(i.student, i), get(i.officer, i), get(i.faculty, i)]);
    const mails = h.outbox.filter((m) => m.subject.startsWith('Please evaluate'));
    assert.deepEqual(mails.map((m) => m.to), ['hr@company.example']);
    await api.post(`${i.url}/reminder`).set(as(i.officer)).expect(200);
    await api.post(`${i.url}/reminder`).set(as(i.officer)).expect(409);
  });

  test('late final documents are accepted, and a draft does not start the evaluation', async () => {
    const i = await h.running();
    goTo(addDays(i.end, 8));
    // A draft from before the uploads.
    await Document.create({ internship: i.id, type: 'summary', status: 'Draft', content: { evaluation: 'Half' } });
    const view = (await sendFile(i, 'finalReport').expect(200)).body.data;
    assert.deepEqual([view.status, doc(view, 'finalReport').late], ['Documents due', true]);
    assert.equal((await sendFile(i, 'summary').expect(200)).body.data.status, 'Under evaluation');
  });

  test('the officer can start the evaluation when documents are missing, but not early', async () => {
    const i = await h.running();
    const start = (token) => api.patch(`${i.url}/status`).set(as(token)).send({ status: 'Under evaluation' });
    await start(i.officer).expect(409);
    goTo(addDays(i.end, 8));
    await start(i.faculty).expect(403);
    assert.equal((await start(i.officer).expect(200)).body.data.status, 'Under evaluation');
    await sendFile(i, 'finalReport').expect(409);
  });
});
