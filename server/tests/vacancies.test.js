const { test, describe, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const Vacancy = require('../src/models/Vacancy');
const dates = require('../src/services/dateService');

const { api, as, PDF } = h;
h.useDatabase();
const realNow = dates.clock.now;
afterEach(() => { dates.clock.now = realNow; });

const put = (token, id, overrides) => api.put(`/api/vacancies/${id}`).set(as(token)).send(h.vacancyFields(overrides));

describe('vacancies', () => {
  test('a company that is not approved cannot post, and a suspended one is hidden', async () => {
    const officer = await h.officer();
    const { token, company } = await h.recruiter();
    const refused = await api.post('/api/vacancies').set(as(token)).send(h.vacancyFields()).expect(409);
    assert.equal(refused.body.error.code, 'COMPANY_NOT_APPROVED');

    const review = (status) => api.post(`/api/companies/${company._id}/review`).set(as(officer)).send({ status, comment: 'x' }).expect(200);
    await review('Approved');
    const vacancy = await h.vacancy(token);
    const student = await h.readyStudent();
    const visible = async () => (await api.get('/api/vacancies').set(as(student)).expect(200)).body.data.length;
    assert.equal(await visible(), 1);
    await review('Suspended');
    assert.equal(await visible(), 0);
    await api.get(`/api/vacancies/${vacancy._id}`).set(as(student)).expect(404);
    await api.post('/api/applications').set(as(student)).send({ vacancy: vacancy._id }).expect(409);
  });

  test('posting needs every field and the technical work declaration; a draft needs a title', async () => {
    const { token } = await h.approvedRecruiter(await h.officer());
    const post = (body) => api.post('/api/vacancies').set(as(token)).send(body);
    const empty = await post({ title: 'X', status: 'Open' }).expect(400);
    for (const field of ['category', 'description', 'mode', 'seats', 'deadline', 'requiredSkills']) {
      assert.ok(empty.body.error.fields[field], field);
    }
    assert.ok((await post(h.vacancyFields({ technicalWork: false })).expect(400)).body.error.fields.technicalWork);
    assert.ok((await post(h.vacancyFields({ category: 'Data entry' })).expect(400)).body.error.fields.category);
    assert.ok((await post(h.vacancyFields({ deadline: '2020-01-01' })).expect(400)).body.error.fields.deadline);

    const draft = (await post({ title: 'Later', status: 'Draft', category: '', deadline: '', mode: '', description: '' }).expect(201)).body.data;
    const student = await h.readyStudent();
    await api.get(`/api/vacancies/${draft._id}`).set(as(student)).expect(404);
    await api.post('/api/applications').set(as(student)).send({ vacancy: draft._id }).expect(404);
    await put(token, draft._id).expect(200);
    await api.delete(`/api/vacancies/${draft._id}`).set(as(token)).expect(409);
  });

  test('search and mode find the right vacancies', async () => {
    const { token } = await h.approvedRecruiter(await h.officer());
    await h.vacancy(token);
    await h.vacancy(token, { title: 'Test Intern', mode: 'Virtual', requiredSkills: ['Selenium'] });
    const student = await h.readyStudent();
    const find = async (query) => (await api.get('/api/vacancies').query(query).set(as(student)).expect(200)).body.data.map((v) => v.title);
    assert.deepEqual(await find({ search: 'selenium' }), ['Test Intern']);
    assert.deepEqual(await find({ mode: 'On-site' }), ['Web Intern']);
    assert.equal((await find({ 'mode[$ne]': 'x', search: '.*(' })).length, 0);
  });

  test('after someone applies, only the description, deadline and seats can change', async () => {
    const { token } = await h.approvedRecruiter(await h.officer());
    const { _id } = await h.vacancy(token);
    await h.apply(await h.readyStudent(), _id);
    assert.equal((await put(token, _id, { title: 'Other' }).expect(409)).body.error.code, 'LOCKED');
    await put(token, _id, { requiredSkills: ['Angular'] }).expect(409);
    await put(token, _id, { description: 'More detail', seats: 3, deadline: dates.addDays(dates.today(), 30) }).expect(200);
  });

  test('seats cannot go below the number already filled', async () => {
    const { token } = await h.approvedRecruiter(await h.officer());
    const { _id } = await h.vacancy(token, { seats: 3 });
    await Vacancy.updateOne({ _id }, { filledSeats: 2 });
    assert.ok((await put(token, _id, { seats: 1 }).expect(409)).body.error.fields.seats);
    await put(token, _id, { seats: 2 }).expect(200);
  });

  test('only drafts can be deleted, and a company cannot touch another company\'s vacancy', async () => {
    const officer = await h.officer();
    const a = await h.approvedRecruiter(officer);
    const b = await h.approvedRecruiter(officer, { email: 'hr@other.example', registrationNo: '7654321', companyName: 'Other' });
    const { _id } = await h.vacancy(a.token, { status: 'Draft' });
    await api.get(`/api/vacancies/${_id}`).set(as(b.token)).expect(404);
    await put(b.token, _id).expect(404);
    await api.delete(`/api/vacancies/${_id}`).set(as(b.token)).expect(404);
    await api.delete(`/api/vacancies/${_id}`).set(as(a.token)).expect(200);
    assert.equal(await Vacancy.countDocuments(), 0);
  });
});

describe('student profile and CV', () => {
  test('skills are saved once, and only a PDF is accepted', async () => {
    const token = await h.student();
    const saved = await api.put('/api/profile').set(as(token))
      .send({ contact: '0300 0000000', preferredField: 'Databases', skills: ['SQL', 'sql', 'Git'], cgpa: 4 }).expect(200);
    assert.equal(saved.body.data.skills.length, 2);
    assert.equal(saved.body.data.cgpa, 3.1);
    await api.post('/api/profile/cv').set(as(token)).attach('cv', Buffer.from('hello'), 'cv.pdf').expect(400);
    await api.put('/api/profile').set(as(token)).send({ skills: [] }).expect(400);
  });

  test('a CV opens only for its student, the officer and companies the student applied to', async () => {
    const officer = await h.officer();
    const a = await h.approvedRecruiter(officer);
    const b = await h.approvedRecruiter(officer, { email: 'hr@other.example', registrationNo: '7654321', companyName: 'Other' });
    const student = await h.readyStudent(1);
    const { cvFile, cvName } = (await api.get('/api/profile').set(as(student))).body.data;
    assert.equal(cvName, 'cv.pdf');
    const open = (token) => api.get(`/api/files/${cvFile}`).set(as(token));

    await open(a.token).expect(404);
    const { _id } = await h.vacancy(a.token);
    const { id } = await h.apply(student, _id);
    assert.deepEqual((await open(a.token).expect(200)).body, PDF);
    await open(student).expect(200);
    await open(officer).expect(200);
    await open(b.token).expect(404);
    await open(await h.readyStudent(2)).expect(404);
    await open(await h.faculty(officer)).expect(404);
    await h.setStatus(student, id, 'Withdrawn').expect(200);
    await open(a.token).expect(404);
  });
});

describe('applying', () => {
  test('a student cannot apply twice, after the deadline, or without a CV', async () => {
    const { token } = await h.approvedRecruiter(await h.officer());
    const { _id } = await h.vacancy(token);
    const send = (student) => api.post('/api/applications').set(as(student)).send({ vacancy: _id });

    const incomplete = await h.student();
    assert.equal((await send(incomplete).expect(409)).body.error.code, 'PROFILE_INCOMPLETE');

    const student = await h.readyStudent(2);
    const both = await Promise.all([send(student), send(student)]);
    assert.deepEqual(both.map((r) => r.status).sort(), [201, 409]);
    assert.equal((await send(student).expect(409)).body.error.code, 'ALREADY_APPLIED');

    const late = await h.readyStudent(3);
    const { deadline } = await Vacancy.findById(_id);
    dates.clock.now = () => Date.parse(`${deadline}T23:59:00+05:00`);
    await api.get(`/api/vacancies/${_id}`).set(as(late)).expect(200);
    dates.clock.now = () => Date.parse(`${dates.addDays(deadline, 1)}T00:00:00+05:00`);
    assert.equal((await send(late).expect(409)).body.error.code, 'VACANCY_CLOSED');
  });

  test('companies see their own applicants, without the CGPA', async () => {
    const officer = await h.officer();
    const a = await h.approvedRecruiter(officer);
    const b = await h.approvedRecruiter(officer, { email: 'hr@other.example', registrationNo: '7654321', companyName: 'Other' });
    const { id } = await h.apply(await h.readyStudent(), (await h.vacancy(a.token))._id);
    const [seen] = (await api.get('/api/applications').set(as(a.token)).expect(200)).body.data;
    assert.equal(seen.student.name, 'Student 1');
    assert.equal(seen.student.cgpa, undefined);
    assert.deepEqual((await api.get('/api/applications').set(as(b.token)).expect(200)).body.data, []);
    await api.get(`/api/applications/${id}`).set(as(b.token)).expect(404);
    await h.setStatus(b.token, id, 'Shortlisted').expect(404);
    await h.setStatus(await h.readyStudent(2), id, 'Withdrawn').expect(404);
  });
});
