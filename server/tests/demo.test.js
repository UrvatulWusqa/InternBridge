const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const h = require('./helpers');
const { seedDemo } = require('../scripts/seedDemo');
const { today, addDays } = require('../src/services/dateService');

h.useDatabase();
const model = (name) => mongoose.model(name);
const names = ['User', 'EligibleStudent', 'Company', 'Vacancy', 'Application', 'Internship', 'WeeklyLog', 'Document', 'StudentProfile'];
const countAll = async () => ({
  ...Object.fromEntries(await Promise.all(names.map(async (name) => [name, await model(name).countDocuments()]))),
  files: await mongoose.connection.db.collection('files.files').countDocuments()
});

test('demo data can be loaded again and leaves real records alone', async () => {
  const officer = await h.officer();
  const { token } = await h.approvedRecruiter(officer);
  await h.apply(await h.readyStudent(), (await h.vacancy(token))._id);
  const real = await countAll();
  await seedDemo(h.PASSWORD);
  const first = await countAll();
  const id = (await model('User').findOne({ email: 'usman@demo.example' })).id;
  await seedDemo('another-password');
  assert.deepEqual(await countAll(), first);
  assert.equal((await model('User').findOne({ email: 'usman@demo.example' })).id, id);
  assert.equal(await model('User').countDocuments({ demo: { $ne: true } }), real.User);
  assert.equal(await model('Application').countDocuments({ status: 'Applied' }), 2);

  const student = await h.login('usman@demo.example', 'another-password');
  const [internship] = (await h.api.get('/api/internships').set(h.as(student)).expect(200)).body.data;
  assert.equal(internship.status, 'Documents due');
  assert.equal(internship.endDate, addDays(today(), -1));
  assert.equal(internship.logs.filter((log) => !log.submittedAt).length, 1);
});

test('demo data stops without a change when it is mixed with real data', async () => {
  await assert.rejects(seedDemo('short'), /DEMO_PASSWORD/);
  await seedDemo(h.PASSWORD);
  const vacancy = await model('Vacancy').findOne({ status: 'Open' });
  await h.apply(await h.readyStudent(), vacancy._id);
  const before = await countAll();
  await assert.rejects(seedDemo(h.PASSWORD), /real data/);
  assert.deepEqual(await countAll(), before);
});
