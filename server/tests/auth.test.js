const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const h = require('./helpers');
const createApp = require('../src/app');
const { PROXY_HOPS } = require('../src/config/constants');
const User = require('../src/models/User');
const Company = require('../src/models/Company');
const EligibleStudent = require('../src/models/EligibleStudent');
const VerificationToken = require('../src/models/VerificationToken');
const { testSwitch } = require('../src/middleware/rateLimits');

const { api, as, PASSWORD } = h;
h.useDatabase();

const signUp = (body = {}) => api.post('/api/auth/register/student')
  .send({ registrationNo: 'FA23-BCS-001', email: 'fa23-bcs-001@isbstudent.comsats.edu.pk', password: PASSWORD, ...body });

describe('student sign-up', () => {
  test('a student who is not on the list cannot sign up', async () => {
    const res = await signUp().expect(400);
    assert.equal(res.body.error.code, 'NOT_ON_LIST');
    assert.equal(await User.countDocuments(), 0);
  });

  test('the email must match the one on the list', async () => {
    await h.listStudent({ email: 'old@uni.example' });
    const res = await signUp().expect(400);
    assert.equal(res.body.error.code, 'NOT_ON_LIST');
  });

  test('only the university email of the same registration number is accepted', async () => {
    await h.listStudent();
    for (const email of ['test@gmail.com', 'fa23-bcs-002@isbstudent.comsats.edu.pk', 'fa23-bcs-001@comsats.edu.pk', 'fa23-bcs-001@isbstudent.comsats.edu.pk.example']) {
      const res = await signUp({ email }).expect(400);
      assert.match(res.body.error.fields.email, /FA23-BCS-001@isbstudent/, email);
    }
    assert.ok((await signUp({ registrationNo: 'BCS-23-1' }).expect(400)).body.error.fields.registrationNo);
    await signUp({ registrationNo: 'Fa23-bcs-001', email: 'FA23-Bcs-001@ISBstudent.comsats.edu.pk' }).expect(201);
  });

  test('semesters and CGPA are checked, and the limits themselves are allowed', async () => {
    await h.listStudent({ completedSemesters: 3 });
    assert.equal((await signUp().expect(400)).body.error.code, 'NOT_ELIGIBLE');
    await EligibleStudent.updateOne({}, { completedSemesters: 4, cgpa: 1.99 });
    assert.equal((await signUp().expect(400)).body.error.code, 'NOT_ELIGIBLE');
    await EligibleStudent.updateOne({}, { cgpa: 2 });
    await signUp({ registrationNo: 'fa23-bcs-001', email: 'FA23-BCS-001@IsbStudent.comsats.edu.pk' }).expect(201);
  });

  test('the same student cannot sign up twice, even at the same moment', async () => {
    await h.listStudent();
    const results = await Promise.all([signUp(), signUp()]);
    assert.ok(results.some((r) => r.status === 201));
    assert.equal(await User.countDocuments(), 1);
    await signUp().expect(201); // Not confirmed yet, so signing up again is allowed.
    await api.post('/api/auth/verify-email').send({ token: h.lastToken(), password: PASSWORD }).expect(200);
    await signUp().expect(409);
    assert.equal(await User.countDocuments(), 1);
  });

  test('a weak password and a missing field are reported beside the field', async () => {
    const res = await signUp({ password: 'short', registrationNo: undefined }).expect(400);
    assert.ok(res.body.error.fields.password);
    assert.ok(res.body.error.fields.registrationNo);
  });
});

describe('email links', () => {
  test('login works only after the email is verified', async () => {
    await h.listStudent();
    await signUp().expect(201);
    const credentials = { email: 'fa23-bcs-001@isbstudent.comsats.edu.pk', password: PASSWORD };
    assert.equal((await api.post('/api/auth/login').send(credentials).expect(403)).body.error.code, 'EMAIL_NOT_VERIFIED');
    await api.post('/api/auth/verify-email').send({ token: h.lastToken(), password: PASSWORD }).expect(200);
    const res = await api.post('/api/auth/login').send(credentials).expect(200);
    assert.equal(res.body.data.user.name, 'Test Student');
  });

  test('a used link is rejected', async () => {
    await h.listStudent();
    await signUp();
    const token = h.lastToken();
    await api.post('/api/auth/verify-email').send({ token, password: PASSWORD }).expect(200);
    assert.equal((await api.post('/api/auth/verify-email').send({ token, password: PASSWORD }).expect(400)).body.error.code, 'INVALID_TOKEN');
  });

  test('an expired link is rejected', async () => {
    await h.listStudent();
    await signUp();
    await VerificationToken.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
    await api.post('/api/auth/verify-email').send({ token: h.lastToken(), password: PASSWORD }).expect(400);
  });

  test('a new link replaces the old one, and the reply never reveals whether an email exists', async () => {
    await h.listStudent();
    await signUp();
    const old = h.lastToken();
    const known = await api.post('/api/auth/resend-verification').send({ email: 'fa23-bcs-001@isbstudent.comsats.edu.pk' }).expect(200);
    const unknown = await api.post('/api/auth/resend-verification').send({ email: 'nobody@uni.example' }).expect(200);
    assert.deepEqual(known.body, unknown.body);
    await h.mails(2);
    await api.post('/api/auth/verify-email').send({ token: old, password: PASSWORD }).expect(400);
    await api.post('/api/auth/verify-email').send({ token: h.lastToken(), password: PASSWORD }).expect(200);
  });

  test('opening a link changes nothing, and confirming needs the password of the sign-up', async () => {
    await h.listStudent();
    await signUp();
    const token = h.lastToken();
    const check = async () => (await api.post('/api/auth/check-link').send({ token, purpose: 'verify-email' }).expect(200)).body.data;
    // A mail scanner opens the link before the student does.
    assert.equal((await check()).status, 'open');
    await api.post('/api/auth/verify-email').send({ token }).expect(400);
    const wrong = await api.post('/api/auth/verify-email').send({ token, password: 'not-my-password' }).expect(400);
    assert.equal(wrong.body.error.code, 'WRONG_PASSWORD');
    assert.equal((await User.findOne()).emailVerified, false);
    // A wrong password does not use up the link, and the right one signs in at once.
    const { body } = await api.post('/api/auth/verify-email').send({ token, password: PASSWORD }).expect(200);
    await api.get('/api/auth/me').set(as(body.data.token)).expect(200);
    assert.equal((await check()).status, 'done');
    await api.post('/api/auth/renew-link').send({ token }).expect(400);
  });

  test('someone who signs up with the number of a classmate gets nothing', async () => {
    await h.listStudent();
    await signUp({ password: 'Attacker-secret-9' });
    const first = h.lastToken();
    // The classmate can still sign up, which ends the first link and password.
    await signUp().expect(201);
    await api.post('/api/auth/verify-email').send({ token: first, password: 'Attacker-secret-9' }).expect(400);
    await api.post('/api/auth/verify-email').send({ token: h.lastToken(), password: 'Attacker-secret-9' }).expect(400);
    await api.post('/api/auth/verify-email').send({ token: h.lastToken(), password: PASSWORD }).expect(200);
    await signUp({ password: 'Attacker-secret-9' }).expect(409);
  });

  test('an old link is renewed only for its own account', async () => {
    await h.listStudent();
    await signUp();
    const old = h.lastToken();
    await VerificationToken.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
    const res = await api.post('/api/auth/renew-link').send({ token: old, email: 'thief@evil.example' }).expect(200);
    assert.equal(res.body.data.email, 'fa23-bcs-001@isbstudent.comsats.edu.pk');
    assert.equal(h.outbox.at(-1).to, 'fa23-bcs-001@isbstudent.comsats.edu.pk');
    await api.post('/api/auth/renew-link').send({ token: 'a'.repeat(64) }).expect(400);
    await api.post('/api/auth/resend-verification').send({ email: 'thief@evil.example' }).expect(200);
    await new Promise((done) => setTimeout(done, 100));
    assert.ok(h.outbox.every((mail) => mail.to === 'fa23-bcs-001@isbstudent.comsats.edu.pk'));
  });

  test('a password reset also confirms the email, for a student and for a company', async () => {
    await h.listStudent();
    await signUp({ password: 'Forgotten-one-1' });
    await h.registerRecruiter().expect(201);
    for (const email of ['fa23-bcs-001@isbstudent.comsats.edu.pk', 'hr@company.example']) {
      const before = h.outbox.length;
      await api.post('/api/auth/forgot-password').send({ email }).expect(200);
      await h.mails(before + 1);
      await api.post('/api/auth/reset-password').send({ token: h.lastToken(), password: 'Blue-horse-7' }).expect(200);
      await h.login(email, 'Blue-horse-7');
    }
    assert.equal((await Company.findOne()).status, 'Pending review');
  });

  test('companies and supervisors cannot use the email of a student', async () => {
    const officer = await h.officer();
    const email = 'fa23-bcs-055@isbstudent.comsats.edu.pk';
    assert.ok((await h.registerRecruiter({ email }).expect(400)).body.error.fields.email);
    assert.ok((await api.post('/api/invitations').set(as(officer)).send({ email, name: 'A' }).expect(400)).body.error.fields.email);
  });

  test('only hashes of passwords and tokens are stored', async () => {
    await h.listStudent();
    await signUp();
    const token = h.lastToken();
    const [user, record] = [await User.findOne().select('+passwordHash').lean(), await VerificationToken.findOne().lean()];
    assert.ok(user.passwordHash.startsWith('$2'));
    assert.ok(!JSON.stringify([user, record]).includes(PASSWORD));
    assert.ok(!JSON.stringify(record).includes(token));
  });

  test('a verification link cannot be used as an invitation', async () => {
    await h.listStudent();
    await signUp();
    await api.post('/api/auth/accept-invite').send({
      token: h.lastToken(), password: PASSWORD, designation: 'Lecturer', expertise: ['Web'], maxInterns: 5
    }).expect(400);
  });
});

describe('recruiter sign-up', () => {
  test('creates a company that waits for review once the email is verified', async () => {
    await h.registerRecruiter().expect(201);
    assert.equal((await Company.findOne()).status, 'Email unverified');
    await api.post('/api/auth/verify-email').send({ token: h.lastToken(), password: PASSWORD }).expect(200);
    assert.equal((await Company.findOne()).status, 'Pending review');
  });

  test('a second account for the same registration number is refused, however it is typed', async () => {
    await h.registerRecruiter().expect(201);
    const res = await h.registerRecruiter({ email: 'second@company.example', registrationNo: '1234567 8' }).expect(409);
    assert.equal(res.body.error.code, 'COMPANY_EXISTS');
    assert.equal(await User.countDocuments(), 1);
  });

  test('an unverified sign-up frees its company number after the link expires, but not before', async () => {
    await h.registerRecruiter({ email: 'typo@company.example' }).expect(201);
    await h.registerRecruiter().expect(409);
    const past = new Date(Date.now() - 25 * 3600 * 1000);
    await User.collection.updateMany({}, { $set: { createdAt: past } });
    await VerificationToken.updateMany({}, { expiresAt: past });
    await h.registerRecruiter().expect(201);
    assert.equal(await Company.countDocuments(), 1);
    assert.equal(await User.exists({ email: 'typo@company.example' }), null);
  });

  test('a verified company is never replaced', async () => {
    await h.recruiter();
    await User.collection.updateMany({}, { $set: { createdAt: new Date(0) } });
    await h.registerRecruiter({ email: 'second@company.example' }).expect(409);
    await h.registerRecruiter({ registrationNo: '7654321' }).expect(409);
  });
});

describe('invitations', () => {
  test('an invited supervisor sets a password and signs in; the link works once', async () => {
    const officer = await h.officer();
    const token = await h.faculty(officer);
    const me = await api.get('/api/auth/me').set(as(token)).expect(200);
    assert.equal(me.body.data.role, 'faculty');
    assert.equal(me.body.data.name, 'Test Faculty');
    await api.post('/api/auth/accept-invite').send({
      token: h.lastToken(), password: 'Another-pass-1', designation: 'X', expertise: ['Y'], maxInterns: 1
    }).expect(400);
  });

  test('inviting again before acceptance sends a new link; afterwards it is refused', async () => {
    const officer = await h.officer();
    const invite = () => api.post('/api/invitations').set(as(officer)).send({ email: 'faculty@uni.example', name: 'A' });
    await invite().expect(201);
    const old = h.lastToken();
    await invite().expect(201);
    assert.notEqual(old, h.lastToken());
    await api.post('/api/auth/accept-invite').send({
      token: h.lastToken(), password: PASSWORD, designation: 'X', expertise: ['Y'], maxInterns: 1
    }).expect(200);
    await invite().expect(409);
  });
});

describe('login', () => {
  test('a wrong password and an unknown email get the same reply', async () => {
    await h.officer();
    const wrong = await api.post('/api/auth/login').send({ email: 'officer@test.example', password: 'nope' }).expect(401);
    const unknown = await api.post('/api/auth/login').send({ email: 'who@test.example', password: 'nope' }).expect(401);
    assert.deepEqual(wrong.body, unknown.body);
  });

  test('an object in place of the email or password is refused', async () => {
    await api.post('/api/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } }).expect(400);
  });

  test('a disabled account loses access at once', async () => {
    const token = await h.officer();
    await User.updateOne({}, { active: false });
    await api.get('/api/auth/me').set(as(token)).expect(401);
  });

  test('repeated failed logins are blocked', async () => {
    testSwitch.enabled = true;
    try {
      const attempt = () => api.post('/api/auth/login').send({ email: 'limit@test.example', password: 'nope' });
      for (let i = 0; i < 10; i += 1) await attempt().expect(401);
      await attempt().expect(429);
    } finally {
      testSwitch.enabled = false;
    }
  });

  test('on Render, limits follow the visitor and not a proxy or a made-up address', async () => {
    testSwitch.enabled = true;
    const app = createApp();
    app.set('trust proxy', PROXY_HOPS);
    const attempt = (visitor, i) =>
      request(app).post('/api/auth/login')
        .set('X-Forwarded-For', `203.0.113.${i}, ${visitor}, 172.70.0.${i}, 10.28.0.${i}`)
        .send({ email: 'proxy@test.example', password: 'nope' });
    try {
      for (let i = 0; i < 10; i += 1) await attempt('198.51.100.7', i).expect(401);
      await attempt('198.51.100.7', 11).expect(429);
      await attempt('198.51.100.8', 12).expect(401);
    } finally {
      testSwitch.enabled = false;
    }
  });
});
