const { test, describe, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const Internship = require('../src/models/Internship');
const User = require('../src/models/User');
const { clock, today, addDays } = require('../src/services/dateService');

const { api, as, sendFile, reviewForm, approveForm } = h;
h.useDatabase();
const realNow = clock.now;
afterEach(() => { clock.now = realNow; });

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
  return { officer, recruiter: recruiter.token, student, faculty, id, url: `/api/internships/${id}` };
}

const formsOf = async (i, token) => (await api.get(i.url).set(as(token)).expect(200)).body.data.forms;
const notices = async (token) => (await api.get('/api/notifications').set(as(token)).expect(200)).body.data.items.map((n) => n.message);

describe('forms and start', () => {
  test('starts only with both forms approved and on the start date', async () => {
    const i = await awaiting();
    const start = addDays(today(), 7);
    await sendFile(i, 'agreement').expect(200);
    await approveForm(i, 'registration');
    goTo(start);
    assert.equal(await statusOf(i.student, i.id), 'Awaiting agreement'); // Submitted, but not approved.
    goTo(addDays(start, -1));
    assert.equal((await reviewForm(i, 'agreement')).body.data.status, 'Awaiting agreement');
    goTo(start);
    assert.equal(await statusOf(i.student, i.id), 'Active');
    assert.equal((await sendFile(i, 'agreement').expect(409)).body.error.code, 'NOT_OPEN');
  });

  test('a form that is approved after the start date starts the internship at once, with its original dates', async () => {
    const i = await awaiting();
    await approveForm(i, 'agreement');
    goTo(addDays(today(), 10));
    assert.equal(await statusOf(i.student, i.id), 'Awaiting agreement');
    const { status, startDate } = await approveForm(i, 'registration');
    assert.equal(status, 'Active');
    assert.ok(startDate < today());
  });

  test('the officer sees a form only after the student submitted it, and is told about it', async () => {
    const i = await awaiting();
    assert.deepEqual(await formsOf(i, i.officer), {});
    await api.post(`${i.url}/forms/agreement/review`).set(as(i.officer)).send({ decision: 'Approved', file: i.id }).expect(409);
    await api.post(`${i.url}/forms/agreement/review`).set(as(i.officer)).send({ decision: 'Approved' }).expect(400);
    await sendFile(i, 'agreement').expect(200);
    const { agreement, registration } = await formsOf(i, i.officer);
    assert.ok(agreement.file && !agreement.review);
    assert.equal(registration, undefined);
    assert.ok((await notices(i.officer)).includes('Student 1 submitted a form: Internship agreement'));
  });

  test('the shown status follows the forms, for every role', async () => {
    const i = await awaiting();
    const shown = async (expected) => {
      for (const token of [i.student, i.faculty, i.recruiter, i.officer]) {
        const [view] = (await api.get('/api/internships').set(as(token)).expect(200)).body.data;
        assert.deepEqual([view.shownStatus, view.status], [expected, expected === 'Active' ? 'Active' : 'Awaiting agreement']);
      }
    };
    await shown('Awaiting agreement');
    await sendFile(i, 'agreement').expect(200);
    await shown('Documents submitted');
    await reviewForm(i, 'agreement', { decision: 'Changes asked', comment: 'Sign it' });
    await shown('Changes asked');
    await approveForm(i, 'agreement');
    await shown('Documents submitted'); // One approval is not enough.
    await approveForm(i, 'registration');
    await shown('Approved');
    goTo(addDays(today(), 7));
    await shown('Active');
  });

  test('forms open once a supervisor is assigned', async () => {
    const officer = await h.officer();
    const { token: recruiter } = await h.approvedRecruiter(officer);
    const student = await h.readyStudent();
    await h.setStatus(student, await h.offered(student, recruiter, (await h.vacancy(recruiter))._id), 'Accepted').expect(200);
    const i = { url: `/api/internships/${(await Internship.findOne()).id}`, student };
    assert.equal((await sendFile(i, 'agreement').expect(409)).body.error.code, 'NOT_OPEN');
    await api.post(`${i.url}/review`).set(as(officer)).send({ decision: 'Approve' }).expect(200);
    await sendFile(i, 'registration').expect(409);
  });

  test('the officer can ask for changes, and an approved form is final', async () => {
    const i = await awaiting();
    await sendFile(i, 'agreement').expect(200);
    assert.equal((await reviewForm(i, 'agreement', { decision: 'Changes asked' })).status, 400);
    const asked = await reviewForm(i, 'agreement', { decision: 'Changes asked', comment: 'The signature is missing' });
    assert.equal(asked.body.data.forms.agreement.review.comment, 'The signature is missing');
    assert.equal((await reviewForm(i, 'agreement')).status, 409); // Decided once for each file.
    assert.ok((await notices(i.student)).includes('Internship agreement: changes asked. Comment: The signature is missing'));
    assert.ok(h.outbox.some((m) => JSON.stringify(m).includes('The signature is missing')));

    const old = (await formsOf(i, i.student)).agreement.file;
    assert.equal((await sendFile(i, 'agreement').expect(200)).body.data.forms.agreement.review, undefined);
    await api.get(`/api/files/${old}`).set(as(i.student)).expect(404);
    // The officer still had the replaced file open.
    assert.equal((await reviewForm(i, 'agreement', { file: old })).status, 409);
    assert.equal((await reviewForm(i, 'agreement')).status, 200);
    assert.ok((await notices(i.student)).includes('Internship agreement: approved'));
    assert.equal((await sendFile(i, 'agreement').expect(409)).body.error.code, 'LOCKED');
  });

  test('only the student, their supervisor and the officer can open a form, and only the student can send one', async () => {
    const i = await awaiting();
    const { file } = (await sendFile(i, 'agreement').expect(200)).body.data.forms.agreement;
    const strangers = [await h.faculty(i.officer, 'other@uni.example'), await h.readyStudent(2)];
    for (const token of [i.student, i.faculty, i.officer]) await api.get(`/api/files/${file}`).set(as(token)).expect(200);
    for (const token of [i.recruiter, ...strangers]) await api.get(`/api/files/${file}`).set(as(token)).expect(404);
    assert.equal(await formsOf(i, i.recruiter), undefined);
    for (const token of [i.officer, i.faculty, i.recruiter]) await sendFile(i, 'agreement', token).expect(403);
    await sendFile(i, 'agreement', strangers[1]).expect(404);
    for (const token of [i.student, i.faculty, i.recruiter]) assert.equal((await reviewForm(i, 'agreement', {}, token)).status, 403);
    await h.upload(i.student, `${i.url}/uploads/agreement`, 'form.docx', h.DOCX).expect(400);
  });

  test('a replaced supervisor is told, and the old message no longer leads to the intern', async () => {
    const i = await awaiting();
    const other = await h.faculty(i.officer, 'other@uni.example');
    const [first, second] = (await User.find({ role: 'faculty' }).sort({ createdAt: 1 })).map((u) => String(u._id));
    const items = async (token) => (await api.get('/api/notifications').set(as(token)).expect(200)).body.data.items.map((n) => [n.message, n.link, n.outdated]);
    const assign = (facultySupervisor) => api.patch(`${i.url}/supervisor`).set(as(i.officer)).send({ facultySupervisor }).expect(200);
    const assigned = ['You have a new intern. Sign their agreement form', `/faculty/interns/${i.id}`, undefined];
    assert.deepEqual(await items(i.faculty), [assigned]);
    await assign(second);
    const [told, old] = await items(i.faculty);
    assert.match(told[0], /now has another faculty supervisor$/);
    assert.deepEqual([told[1], told[2]], ['/faculty/interns', undefined]);
    assert.deepEqual(old, [assigned[0], '/faculty/interns', 'Changed']);
    assert.deepEqual(await items(other), [assigned]);
    // The first supervisor gets the intern back, so the messages are right again.
    await assign(first);
    assert.equal((await items(i.faculty)).some((n) => n[2]), false);
    assert.equal((await items(other)).at(-1)[2], 'Changed');
  });

  test('a new supervisor makes the uploaded agreement outdated', async () => {
    const i = await awaiting();
    await approveForm(i, 'agreement');
    await approveForm(i, 'registration');
    await h.faculty(i.officer, 'other@uni.example');
    const facultySupervisor = String((await User.findOne({ email: 'other@uni.example' }))._id);
    const { forms } = (await api.patch(`${i.url}/supervisor`).set(as(i.officer)).send({ facultySupervisor }).expect(200)).body.data;
    assert.deepEqual([forms.agreement.review.decision, forms.registration.review.decision], ['Changes asked', 'Approved']);
    goTo(addDays(today(), 8));
    assert.equal(await statusOf(i.student, i.id), 'Awaiting agreement');
    assert.equal((await approveForm(i, 'agreement')).status, 'Active');
  });

  test('documents become due on the day after the end date', async () => {
    const i = await awaiting();
    for (const type of ['agreement', 'registration']) await approveForm(i, type);
    const end = addDays(today(), 7 + 41);
    goTo(end);
    // Several pages can load at the same moment.
    assert.deepEqual(await Promise.all([i.student, i.officer, i.faculty].map((token) => statusOf(token, i.id))), ['Active', 'Active', 'Active']);
    goTo(addDays(end, 1));
    const list = (await api.get('/api/internships?status=Documents due').set(as(i.officer)).expect(200)).body.data;
    assert.equal(list.length, 1);
    assert.deepEqual((await Internship.findById(i.id)).statusHistory.map((s) => s.to).slice(-2), ['Active', 'Documents due']);
  });
});
