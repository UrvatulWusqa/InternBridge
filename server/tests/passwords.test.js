const { test } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const User = require('../src/models/User');
const { passwordProblem } = require('../src/services/passwordService');
const { hashPassword } = require('../src/services/authService');

const { api, PASSWORD } = h;
h.useDatabase();

test('a new password needs every kind of character and must not be common', () => {
  for (const [password, expected] of [
    ['Ab1!xyz', /8 characters/], ['blue-horse-7', /capital/], ['BLUE-HORSE-7', /small/], ['Blue-horse-x', /number/], ['BlueHorse77', /symbol/],
    ['Blue Horse 77', /symbol/], [`Aa1!${'xyz'.repeat(30)}`, /too long/], ['Blue-7777-x', /repeat/],
    ['Password-1', /common/], ['P@ssw0rd-1', /common/], ['Qwerty-789', /common/], ['Comsats#26', /common/], ['InternBridge-1', /common/]
  ]) assert.match(passwordProblem(password) ?? 'accepted', expected, password);
  for (const good of [PASSWORD, 'Blue-horse-7', 'Éclair#çà99x', 'Tr4in!Station']) assert.equal(passwordProblem(good), undefined, good);
});

const refused = async (request, pattern) => assert.match((await request.expect(400)).body.error.fields.password, pattern);
const personal = /name, email or registration/;

test('sign up refuses weak and personal passwords', async () => {
  await h.listStudent({ name: 'Ayesha Tariq' });
  const student = (password) => api.post('/api/auth/register/student')
    .send({ registrationNo: 'FA23-BCS-001', email: 'fa23-bcs-001@isbstudent.comsats.edu.pk', password });
  await refused(student('aaaaaaaa'), /capital/);
  await refused(student('My-ayesha-9'), personal);
  await refused(student('Fa23-Bcs-001!'), personal);
  await student(PASSWORD).expect(201);
  await refused(h.registerRecruiter({ password: 'Recruiter-99' }), personal); // Their name is Test Recruiter.
  await refused(h.registerRecruiter({ password: 'weakling' }), /capital/);
});

test('an invitation refuses a personal password, and the link still works after that', async () => {
  const officer = await h.officer();
  await api.post('/api/invitations').set(h.as(officer)).send({ email: 'sana@uni.example', name: 'Sana Iqbal' }).expect(201);
  const accept = (password) => api.post('/api/auth/accept-invite')
    .send({ token: h.lastToken(), password, designation: 'Lecturer', expertise: ['Web'], maxInterns: 5 });
  await refused(accept('Iqbal-2026!'), personal);
  await accept(PASSWORD).expect(200);
});

test('an older weak password still signs in, and a reset needs a strong and different one', async () => {
  await User.create({ email: 'old@test.example', passwordHash: await hashPassword('oldweak1'), role: 'officer', emailVerified: true });
  await h.login('old@test.example', 'oldweak1');
  await api.post('/api/auth/forgot-password').send({ email: 'old@test.example' }).expect(200);
  await h.mails(1);
  const token = h.lastToken();
  const reset = (password) => api.post('/api/auth/reset-password').send({ token, password });
  await refused(reset('oldweak1'), /capital/);
  await reset(PASSWORD).expect(200);
  await api.post('/api/auth/forgot-password').send({ email: 'old@test.example' }).expect(200);
  await h.mails(2);
  const again = (password) => api.post('/api/auth/reset-password').send({ token: h.lastToken(), password });
  await refused(again(PASSWORD), /current password/);
  await again('Blue-horse-7').expect(200); // The refusal did not use up the link.
});
