const { test } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const h = require('./helpers');

const { api, as, PDF } = h;
h.useDatabase();

const ANY_ID = '64b000000000000000000000';

test('each protected endpoint refuses visitors and the wrong roles', async () => {
  const officer = await h.officer();
  const tokens = {
    officer,
    student: await h.student(),
    faculty: await h.faculty(officer),
    recruiter: (await h.recruiter()).token
  };
  const endpoints = [
    ['get', '/api/eligible-students', ['officer']],
    ['post', '/api/eligible-students/import', ['officer']],
    ['get', '/api/invitations', ['officer']],
    ['post', '/api/invitations', ['officer']],
    ['post', `/api/companies/${ANY_ID}/review`, ['officer']],
    ['put', `/api/companies/${ANY_ID}`, ['recruiter']],
    ['get', '/api/companies', ['officer', 'recruiter']],
    ['get', `/api/companies/${ANY_ID}`, ['officer', 'recruiter']],
    ['get', '/api/profile', ['student', 'recruiter']],
    ['put', '/api/profile', ['student', 'recruiter']],
    ['post', '/api/profile/cv', ['student']],
    ['get', '/api/faculty', ['officer']],
    ['get', '/api/vacancies', ['student', 'recruiter']],
    ['post', '/api/vacancies', ['recruiter']],
    ['get', `/api/vacancies/${ANY_ID}`, ['student', 'recruiter']],
    ['put', `/api/vacancies/${ANY_ID}`, ['recruiter']],
    ['delete', `/api/vacancies/${ANY_ID}`, ['recruiter']],
    ['get', '/api/applications', ['student', 'recruiter']],
    ['post', '/api/applications', ['student']],
    ['get', `/api/applications/${ANY_ID}`, ['student', 'recruiter']],
    ['patch', `/api/applications/${ANY_ID}/status`, ['student', 'recruiter']],
    ['get', '/api/internships', ['student', 'recruiter', 'faculty', 'officer']],
    ['post', '/api/internships/self-arranged', ['student']],
    ['get', `/api/internships/${ANY_ID}`, ['student', 'recruiter', 'faculty', 'officer']],
    ['post', `/api/internships/${ANY_ID}/review`, ['officer']],
    ['patch', `/api/internships/${ANY_ID}/supervisor`, ['officer']],
    ['patch', `/api/internships/${ANY_ID}/office-checks`, ['officer']],
    ['post', `/api/internships/${ANY_ID}/agreement/accept`, ['student', 'faculty', 'officer']],
    ['get', '/api/interviews', ['student', 'recruiter']],
    ['post', '/api/interviews', ['recruiter']],
    ['patch', `/api/interviews/${ANY_ID}`, ['recruiter']],
    ['get', '/api/notifications', ['student', 'recruiter', 'faculty', 'officer']],
    ['patch', `/api/notifications/${ANY_ID}/read`, ['student', 'recruiter', 'faculty', 'officer']],
    ['get', '/api/stats/overview', ['officer']],
    ['get', '/api/templates', ['student', 'recruiter', 'faculty', 'officer']],
    ['post', '/api/templates/proposal', ['officer']],
    ['post', `/api/internships/${ANY_ID}/documents`, ['student']],
    ['post', `/api/internships/${ANY_ID}/uploads/proposal`, ['student']],
    ['post', `/api/internships/${ANY_ID}/logs`, ['student']],
    ['post', `/api/internships/${ANY_ID}/evaluations`, ['recruiter', 'faculty', 'officer']],
    ['post', `/api/internships/${ANY_ID}/reminder`, ['officer']],
    ['put', `/api/logs/${ANY_ID}`, ['student']],
    ['post', `/api/logs/${ANY_ID}/review`, ['recruiter', 'faculty']],
    ['patch', `/api/logs/${ANY_ID}/counts`, ['officer']],
    ['post', `/api/documents/${ANY_ID}/review`, ['recruiter', 'faculty']],
    ['patch', `/api/documents/${ANY_ID}/counts`, ['officer']],
    ['patch', `/api/internships/${ANY_ID}/status`, ['officer']]
  ];
  for (const [method, url, allowed] of endpoints) {
    await api[method](url).expect(401);
    for (const [role, token] of Object.entries(tokens)) {
      const { status } = await api[method](url).set(as(token));
      if (allowed.includes(role)) assert.notEqual(status, 403, `${role} should reach ${method} ${url}`);
      else assert.equal(status, 403, `${role} must not reach ${method} ${url}`);
    }
  }
});

test('a false or changed login token is refused', async () => {
  const token = await h.officer();
  const { sub } = jwt.decode(token);
  await api.get('/api/auth/me').set(as(jwt.sign({ role: 'officer' }, 'x'.repeat(40), { subject: sub }))).expect(401);
  await api.get('/api/auth/me').set(as(jwt.sign({ role: 'officer' }, '', { subject: sub, algorithm: 'none' }))).expect(401);
});

test('a recruiter sees only their own company and its document', async () => {
  const officer = await h.officer();
  const a = await h.recruiter();
  const b = await h.recruiter({ email: 'hr@other.example', registrationNo: '7654321', companyName: 'Other' });

  const list = await api.get('/api/companies').set(as(a.token)).expect(200);
  assert.deepEqual(list.body.data.map((c) => c._id), [a.company._id]);
  await api.get(`/api/companies/${b.company._id}`).set(as(a.token)).expect(404);
  await api.put(`/api/companies/${b.company._id}`).set(as(a.token))
    .send({ name: 'Stolen', registrationType: 'NTN', registrationNo: '7654321' }).expect(404);

  const file = `/api/files/${b.company.documentFile}`;
  await api.get(file).expect(401);
  await api.get(file).set(as(a.token)).expect(404);
  await api.get(file).set(as(await h.student())).expect(404);
  const download = await api.get(file).set(as(b.token)).expect(200);
  assert.deepEqual(download.body, PDF);
  assert.match(download.headers['content-disposition'], /^attachment/);
  await api.get(file).set(as(officer)).expect(200);
  await api.get(`/api/files/${ANY_ID}`).set(as(officer)).expect(404);
  await api.get('/api/files/not-an-id').set(as(officer)).expect(404);
});
