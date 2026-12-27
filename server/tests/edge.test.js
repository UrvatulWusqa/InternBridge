// Strange input and bad timing, sent to every part of the API.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const h = require('./helpers');
const { today, addDays } = require('../src/services/dateService');

const { api, as, PDF } = h;
h.useDatabase();

// Anything the server did not expect is printed with console.error, so the tests can look for it.
const crashes = [];
const original = console.error;
before(() => { console.error = (...args) => crashes.push(args.map((a) => a?.stack ?? a).join(' ').slice(0, 400)); });
after(() => { console.error = original; });

const BODIES = [
  undefined, {}, [], [1], { status: null }, { status: { $ne: null } }, { status: 'Offered', offer: null }, { status: 'Offered', offer: 'x' },
  { status: ['Accepted'] }, { decision: { $gt: '' }, comment: 5 }, { decision: 'Approve', facultySupervisor: 'x' }, { scores: [] }, { scores: { a: {} }, draft: true },
  { type: 'proposal', content: null }, { type: 'proposal', content: 'x', draft: true }, { type: 'constructor', content: {} }, { type: 'progress', number: 60, content: { workDone: 'a', problems: 'a', plan: 'a' } },
  { type: '__proto__' }, { week: 1, tasks: { $gt: '' }, hours: '1e999' }, { week: 200, tasks: 'a', hours: 1 }, { email: { $gt: '' }, password: { $gt: '' }, token: { $gt: '' } },
  { registrationNo: ['FA23-BCS-001'], email: ['a@b.example'], password: ['12345678'] }, { registrationNo: 7, email: 7, password: 7, purpose: 7, token: 7 },
  { title: 'T', status: 'Draft', requiredSkills: 'x', seats: 'many', deadline: 'soon' }, { title: 'T', status: 'Draft', requiredSkills: [null, {}], seats: -1 },
  { application: { $ne: 1 }, date: '2027-02-31', start: '10:00', end: '11:00', mode: 'x', locationOrLink: ' ' }, { contact: '0300 0000000', preferredField: 'x', skills: { 0: 'a' } },
  { counts: 'true' }, { facultySupervisor: { $ne: null } }, { decision: 'Approved', file: { $ne: null } }, { decision: 'Disapproved', comment: { $ne: 1 }, file: '000000000000000000000000' }, { name: 'x'.repeat(5000), text: '\u0000' }
];
const IDS = ['x', '%00', '000000000000000000000000', '[object Object]', '..%2f..'];

test('no malformed request can crash the server', async () => {
  const i = await h.running();
  const records = { applications: 'Application', vacancies: 'Vacancy', companies: 'Company' };
  for (const [key, name] of Object.entries(records)) records[key] = (await mongoose.model(name).findOne()).id;
  await h.sendLog(i, 1).expect(201);
  const log = (await mongoose.model('WeeklyLog').findOne()).id;
  const routes = [
    'get auth/me', 'post auth/login', 'post auth/register/student', 'post auth/register/recruiter', 'post auth/verify-email', 'post auth/check-link',
    'post auth/renew-link', 'post auth/resend-verification', 'post auth/forgot-password', 'post auth/reset-password', 'post auth/accept-invite',
    'get companies', 'get companies/:id', 'put companies/:id', 'post companies/:id/review', 'get eligible-students', 'post eligible-students/import',
    'get faculty', 'get files/:id', 'get internships', 'post internships/self-arranged', 'get internships/:id', 'post internships/:id/review',
    'patch internships/:id/supervisor', 'post internships/:id/forms/agreement/review', 'post internships/:id/forms/constructor/review', 'patch internships/:id/status',
    'post internships/:id/documents', 'post internships/:id/uploads/summary', 'post internships/:id/uploads/constructor', 'get templates', 'post templates/:id', 'post internships/:id/logs', 'post internships/:id/evaluations', 'post internships/:id/reminder',
    'put logs/:id', 'post logs/:id/review', 'patch logs/:id/counts', 'post documents/:id/review', 'patch documents/:id/counts',
    'get interviews', 'post interviews', 'patch interviews/:id', 'get invitations', 'post invitations', 'get notifications', 'patch notifications/:id/read',
    'get profile', 'put profile', 'post profile/cv', 'get stats/overview', 'get vacancies', 'post vacancies', 'get vacancies/:id', 'put vacancies/:id', 'delete vacancies/:id',
    'get applications', 'post applications', 'get applications/:id', 'patch applications/:id/status'
  ];
  const own = { ...records, internships: i.id, logs: log };
  const query = '?search=a&search=b&page=-1&page[$gt]=1&status[$ne]=x&vacancy[$ne]=x&internship=x&term[]=1&sort=__proto__&mode[]=Hybrid';
  const jobs = [];
  for (const route of routes) {
    const [method, path] = route.split(' ');
    const ids = path.includes(':id') ? [...IDS, own[path.split('/')[0]]].filter(Boolean) : [''];
    for (const token of [i.officer, i.recruiter, i.student, i.faculty]) {
      for (const id of ids) {
        // One odd body is enough for an odd id.
        const bodies = method === 'get' || method === 'delete' ? [undefined] : IDS.includes(id) ? BODIES.slice(1, 2) : BODIES;
        for (const body of bodies) {
          jobs.push(() => api[method](`/api/${path.replace(':id', id)}${method === 'get' ? query : ''}`).set(as(token)).send(body)
            .then((res) => res.status >= 500 && `${route} ${id} ${JSON.stringify(body)?.slice(0, 80)} -> ${res.status}`));
        }
      }
    }
  }
  const failed = [];
  for (let n = 0; n < jobs.length; n += 40) failed.push(...(await Promise.all(jobs.slice(n, n + 40).map((job) => job()))).filter(Boolean));
  assert.deepEqual([...new Set(failed)].slice(0, 15), [], crashes.slice(0, 5).join('\n'));
});

test('broken addresses, JSON and headers get a clear 4xx answer', async () => {
  for (const path of ['/api/%E0%A4%A', '/api/files/%E0%A4%A', '/%E0%A4%A']) await api.get(path).expect((res) => assert.ok(res.status < 500, `${path} ${res.status}`));
  await api.post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":').expect(400);
  await api.post('/api/auth/login').set('Content-Type', 'application/json; charset=nonsense').send('{}').expect(415);
  await api.post('/api/auth/login').send({ email: 'x'.repeat(300000) }).expect((res) => assert.ok([400, 413].includes(res.status)));
  for (const header of ['Bearer', 'Bearer ', 'Bearer a.b.c', 'Basic abc', 'Bearer null']) await api.get('/api/auth/me').set('Authorization', header).expect(401);
});

test('double clicks save everything once', async () => {
  const i = await h.running();
  const twice = async (send, ok) => assert.equal((await Promise.all([send(), send()])).filter((r) => r.status === ok).length, 1);
  await twice(() => h.sendLog(i, 1), 201);
  const log = (await mongoose.model('WeeklyLog').findOne()).id;
  await twice(() => api.post(`/api/logs/${log}/review`).set(as(i.faculty)).send({ decision: 'Approved' }), 200);
  const stop = () => api.patch(`${i.url}/status`).set(as(i.officer)).send({ status: 'Cancelled', comment: 'The company closed' });
  await twice(stop, 200);
  assert.equal((await mongoose.model('Vacancy').findOne()).filledSeats, 0); // One seat back, not two.
});

test('the name of a file keeps letters of every language', async () => {
  const student = await h.readyStudent();
  const res = await api.post('/api/profile/cv').set(as(student)).attach('cv', PDF, 'عائشہ résumé.pdf').expect(200);
  assert.equal(res.body.data.cvName, 'عائشہ résumé.pdf');
  await api.get(`/api/files/${res.body.data.cvFile}`).set(as(student)).expect(200);
});

test('text with HTML is kept as plain text', async () => {
  const { token } = await h.approvedRecruiter(await h.officer());
  const title = '<img src=x onerror=alert(1)>';
  assert.equal((await h.vacancy(token, { title })).title, title);
});

test('a cancelled or refused placement lets the student start again', async () => {
  const i = await h.running();
  await api.patch(`${i.url}/status`).set(as(i.officer)).send({ status: 'Cancelled', comment: 'Closed' }).expect(200);
  const second = await h.vacancy(i.recruiter, { title: 'Second' });
  const application = await h.offered(i.student, i.recruiter, second._id);
  await h.setStatus(i.student, application, 'Accepted').expect(200);
  await h.sendLog(i, 1).expect(409);
});

test('an offer cannot be accepted after its start date', async () => {
  const officer = await h.officer();
  const { token } = await h.approvedRecruiter(officer);
  const student = await h.readyStudent();
  const application = await h.offered(student, token, (await h.vacancy(token))._id);
  h.goTo(addDays(today(), 60));
  const res = await h.setStatus(student, application, 'Accepted');
  h.resetClock();
  assert.equal(res.body.error.code, 'OFFER_EXPIRED');
});

test('only the site itself and PDFs from memory can be shown in a frame', async () => {
  const { headers } = await api.get('/api/health');
  assert.match(headers['content-security-policy'], /frame-src 'self' blob:(;|$)/);
  assert.match(headers['content-security-policy'], /object-src 'none'/);
});
