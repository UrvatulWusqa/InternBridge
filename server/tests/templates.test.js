const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const h = require('./helpers');

const { api, as, upload, sendFile, DOCX, PDF } = h;
h.useDatabase();
afterEach(h.resetClock);

const files = () => mongoose.connection.db.collection('files.files').countDocuments();
const send = (token, key, name = 'form.docx', file = DOCX) => upload(token, `/api/templates/${key}`, name, file);

test('the officer uploads and replaces a template, and everyone who is signed in can download it', async () => {
  const officer = await h.officer();
  const { token: recruiter } = await h.recruiter();
  const readers = [officer, recruiter, await h.student(), await h.faculty(officer)];
  const empty = (await api.get('/api/templates').set(as(officer)).expect(200)).body.data;
  assert.deepEqual(empty.map((t) => t.key), ['agreement', 'registration', 'proposal', 'log', 'summary', 'finalReport']);
  assert.ok(empty.every((t) => !t.file));

  const before = await files();
  const find = (res) => res.body.data.find((t) => t.key === 'proposal');
  const first = find(await send(officer, 'proposal').expect(200));
  const second = find(await send(officer, 'proposal', 'new form.docx').expect(200));
  assert.equal(second.name, 'new form.docx');
  assert.equal(await files(), before + 1); // The old file is gone.
  await api.get(`/api/files/${first.file}`).set(as(officer)).expect(404);
  for (const token of readers) {
    const res = await api.get(`/api/files/${second.file}`).set(as(token)).buffer().parse((r, done) => {
      const parts = []; r.on('data', (part) => parts.push(part)); r.on('end', () => done(null, Buffer.concat(parts)));
    }).expect(200);
    assert.match(res.headers['content-type'], /wordprocessingml/);
    assert.deepEqual(res.body, DOCX);
  }
  await api.get(`/api/files/${second.file}`).expect(401);
});

test('only Word files are accepted as templates', async () => {
  const officer = await h.officer();
  await send(officer, 'log', 'form.pdf', PDF).expect(400);
  await send(officer, 'log', 'form.docx', PDF).expect(400);
  await send(officer, 'log', 'form.docx', Buffer.from('PK\x03\x04 another archive')).expect(400);
  await send(officer, 'log', 'form.docx', Buffer.concat([DOCX, Buffer.alloc(1024 * 1024 + 1)])).expect((res) => assert.ok([400, 413].includes(res.status)));
  await send(officer, 'constructor').expect(404);
  await api.post('/api/templates/log').set(as(officer)).expect(400);
  assert.equal(await files(), 0);
});

test('the agreement and registration copies are optional, open before the start, and hidden from the company', async () => {
  const officer = await h.officer();
  const { token: recruiter } = await h.approvedRecruiter(officer);
  const student = await h.readyStudent();
  await h.setStatus(student, await h.offered(student, recruiter, (await h.vacancy(recruiter))._id), 'Accepted').expect(200);
  const { id } = (await api.get('/api/internships').set(as(student))).body.data[0];
  const i = { url: `/api/internships/${id}`, student };

  const first = (await sendFile(i, 'agreement').expect(200)).body.data;
  assert.equal(first.status, 'Pending approval');
  const { agreement } = (await sendFile(i, 'agreement').expect(200)).body.data.forms; // Replaced before the start
  await api.get(`/api/files/${first.forms.agreement.file}`).set(as(student)).expect(404);
  for (const token of [student, officer]) await api.get(`/api/files/${agreement.file}`).set(as(token)).expect(200);
  for (const token of [recruiter, await h.faculty(officer), await h.readyStudent(2)]) await api.get(`/api/files/${agreement.file}`).set(as(token)).expect(404);
  assert.equal((await api.get(i.url).set(as(recruiter)).expect(200)).body.data.forms, undefined);
});

test('an internship starts without the copies, and after the start a copy can be added once', async () => {
  const i = await h.running();
  const view = (await api.get(i.url).set(as(i.student)).expect(200)).body.data;
  assert.deepEqual([view.status, view.forms], ['Active', {}]);
  const { file } = (await sendFile(i, 'registration').expect(200)).body.data.forms.registration;
  assert.equal((await sendFile(i, 'registration').expect(409)).body.error.code, 'LOCKED');
  for (const token of [i.student, i.faculty, i.officer]) await api.get(`/api/files/${file}`).set(as(token)).expect(200);
  await api.patch(`${i.url}/status`).set(as(i.officer)).send({ status: 'Cancelled', comment: 'Closed' }).expect(200);
  await sendFile(i, 'agreement').expect(409);
});
