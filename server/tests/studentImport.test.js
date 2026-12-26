const { test } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const EligibleStudent = require('../src/models/EligibleStudent');

const { api, as } = h;
h.useDatabase();

const HEADER = 'Registration no.,Name,University email,Program,Completed semesters,CGPA';
const upload = (token, rows, name = 'students.csv') =>
  api.post('/api/eligible-students/import').set(as(token)).attach('file', Buffer.from([HEADER, ...rows].join('\r\n')), name);

test('good rows are added; invalid and duplicate rows are reported with their line', async () => {
  const officer = await h.officer();
  const res = await upload(officer, [
    'fa23-bcs-001,"Khan, Test",One@Uni.example,BSCS,6,3.2',
    'FA23-BCS-001,Same Number,two@uni.example,BSCS,6,3.2',
    'FA23-BCS-003,Same Email,one@uni.example,BSCS,6,3.2',
    'FA23-BCS-004,Bad CGPA,four@uni.example,BSCS,6,4.5',
    'FA23-BCS-005,No Semesters,five@uni.example,BSCS,,3.0',
    'FA23-BCS-006,Bad Email,not-an-email,BSCS,6,3.0',
    'FA23-BCS-007,Good Two,seven@uni.example,BSSE,4,2'
  ]).expect(200);
  const { added, updated, skipped, problems } = res.body.data;
  assert.deepEqual({ added, updated, skipped }, { added: 2, updated: 0, skipped: 5 });
  assert.deepEqual(problems.map((p) => p.line), [3, 4, 5, 6, 7]);
  const saved = await EligibleStudent.findOne({ registrationNo: 'FA23-BCS-001' });
  assert.equal(saved.name, 'Khan, Test');
  assert.equal(saved.email, 'one@uni.example');
});

test('importing again updates details, but keeps the email of a claimed account', async () => {
  const officer = await h.officer();
  await h.student();
  await h.listStudent({ registrationNo: 'FA23-BCS-002', email: 'free@uni.example' });
  const res = await upload(officer, [
    'FA23-BCS-001,New Name,changed@uni.example,BSCS,7,3.5',
    'FA23-BCS-002,Other,changed2@uni.example,BSCS,7,3.5'
  ]).expect(200);
  assert.equal(res.body.data.updated, 2);
  assert.equal(res.body.data.warnings.length, 1);
  const [claimed, free] = await EligibleStudent.find().sort('registrationNo');
  assert.equal(claimed.email, 'student@uni.example');
  assert.equal(claimed.cgpa, 3.5);
  assert.ok(claimed.claimedBy);
  assert.equal(free.email, 'changed2@uni.example');
});

test("a row cannot take another student's email", async () => {
  const officer = await h.officer();
  await h.listStudent();
  const res = await upload(officer, ['FA23-BCS-009,Thief,student@uni.example,BSCS,6,3']).expect(200);
  assert.equal(res.body.data.added, 0);
  assert.match(res.body.data.problems[0].message, /FA23-BCS-001/);
});

test('missing columns, empty files and other file types are refused', async () => {
  const officer = await h.officer();
  const send = (content, name) =>
    api.post('/api/eligible-students/import').set(as(officer)).attach('file', Buffer.from(content), name);
  assert.match((await send('Name,CGPA\nA,3', 'a.csv').expect(400)).body.error.message, /registrationNo/);
  await send(HEADER, 'a.csv').expect(400);
  await send(`${HEADER}\n`, 'a.xlsx').expect(400);
});

test('the list can be searched, and special characters are harmless', async () => {
  const officer = await h.officer();
  await h.listStudent();
  const search = async (q) =>
    (await api.get('/api/eligible-students').query({ search: q }).set(as(officer)).expect(200)).body.data.total;
  assert.equal(await search('bcs-001'), 1);
  assert.equal(await search('.*'), 0);
  assert.equal(await search('('), 0);
});
