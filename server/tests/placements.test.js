const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const Application = require('../src/models/Application');
const Company = require('../src/models/Company');
const EligibleStudent = require('../src/models/EligibleStudent');
const FacultyProfile = require('../src/models/FacultyProfile');
const Internship = require('../src/models/Internship');
const User = require('../src/models/User');
const Vacancy = require('../src/models/Vacancy');
const { today, addDays } = require('../src/services/dateService');

const { api, as } = h;
h.useDatabase();

const review = (token, id, body) => api.post(`/api/internships/${id}/review`).set(as(token)).send(body);
const supervisorId = async (email = 'faculty@uni.example') => String((await User.findOne({ email }))._id);

// A platform placement that waits for the officer.
async function placement() {
  const officer = await h.officer();
  const recruiter = await h.approvedRecruiter(officer);
  const vacancy = await h.vacancy(recruiter.token);
  const student = await h.readyStudent();
  const application = await h.offered(student, recruiter.token, vacancy._id);
  await h.setStatus(student, application, 'Accepted').expect(200);
  return { officer, recruiter, vacancy, student, application, id: String((await Internship.findOne())._id) };
}

const request = (overrides = {}) => ({
  companyName: 'Small Host', website: '', contactName: 'Host Person', contactEmail: 'host@small.example',
  role: 'Backend Intern', mode: 'Hybrid', startDate: addDays(today(), 10), endDate: addDays(today(), 10 + 41),
  hoursPerWeek: 30, supervisorName: 'Host Boss', description: 'Build an API', ...overrides
});
const send = (token, overrides) => api.post('/api/internships/self-arranged').set(as(token)).send(request(overrides));
const NUMBER = { registrationType: 'SECP', registrationNo: '55555-1' };

describe('platform placement', () => {
  test('approving and assigning a supervisor leads to Awaiting agreement', async () => {
    const { officer, recruiter, student, id } = await placement();
    const faculty = await h.faculty(officer);
    await api.get(`/api/internships/${id}`).set(as(faculty)).expect(404);
    const res = await review(officer, id, { decision: 'Approve', facultySupervisor: await supervisorId(), isSummer: true }).expect(200);
    assert.equal(res.body.data.status, 'Awaiting agreement');
    assert.equal(res.body.data.isSummer, true);
    assert.equal(res.body.data.facultySupervisor.name, 'Test Faculty');
    assert.deepEqual(res.body.data.statusHistory.map((s) => s.to), ['Pending approval', 'Awaiting supervisor', 'Awaiting agreement']);

    const asFaculty = (await api.get(`/api/internships/${id}`).set(as(faculty)).expect(200)).body.data;
    assert.equal(asFaculty.student.cgpa, undefined);
    await api.get(`/api/internships/${id}`).set(as(recruiter.token)).expect(200);
    await api.get(`/api/internships/${id}`).set(as(student)).expect(200);
    await review(officer, id, { decision: 'Approve' }).expect(409);
  });

  test('other people cannot open or list the placement', async () => {
    const { officer, id } = await placement();
    const others = [
      await h.readyStudent(2), await h.faculty(officer),
      (await h.approvedRecruiter(officer, { email: 'hr@other.example', registrationNo: '7654321', companyName: 'Other' })).token
    ];
    for (const token of others) {
      await api.get(`/api/internships/${id}`).set(as(token)).expect(404);
      assert.deepEqual((await api.get('/api/internships').set(as(token)).expect(200)).body.data, []);
    }
  });

  test('rejecting needs a reason, frees the seat and keeps withdrawn applications withdrawn', async () => {
    const { officer, recruiter, vacancy, student, id } = await placement();
    await Application.updateMany({ status: { $ne: 'Accepted' } }, { status: 'Withdrawn' });
    assert.ok((await review(officer, id, { decision: 'Reject' }).expect(400)).body.error.fields.comment);
    await review(officer, id, { decision: 'Reject', comment: 'Not technical' }).expect(200);
    assert.match(h.outbox.at(-1).text, /Not technical/);
    const again = (await api.get(`/api/vacancies/${vacancy._id}`).set(as(recruiter.token))).body.data;
    assert.equal(again.filledSeats, 0);
    assert.equal(again.shownStatus, 'Open');
    // The student is free to find another placement.
    await send(student).expect(201);
  });

  test('a student who is no longer eligible, or a suspended company, cannot be approved', async () => {
    const { officer, recruiter, id } = await placement();
    await EligibleStudent.updateOne({}, { cgpa: 1.9 });
    assert.equal((await review(officer, id, { decision: 'Approve' }).expect(409)).body.error.code, 'CHECKS_FAILED');
    await EligibleStudent.updateOne({}, { cgpa: 3 });
    await Company.updateOne({ _id: recruiter.company._id }, { status: 'Suspended' });
    await review(officer, id, { decision: 'Approve' }).expect(409);
  });

  test('a full supervisor cannot be chosen, and a supervisor can be replaced', async () => {
    const { officer, id } = await placement();
    await h.faculty(officer);
    await h.faculty(officer, 'second@uni.example');
    await FacultyProfile.updateOne({ user: await supervisorId() }, { maxInterns: 1 });
    const student = (await h.readyStudent(2)) && (await User.findOne({ email: 'fa23-bcs-002@isbstudent.comsats.edu.pk' }));
    await Internship.create({
      student: student._id, source: 'Platform', role: 'X', startDate: '2026-11-01', endDate: '2026-12-31',
      status: 'Active', facultySupervisor: await supervisorId()
    });
    const full = await review(officer, id, { decision: 'Approve', facultySupervisor: await supervisorId() }).expect(409);
    assert.equal(full.body.error.code, 'SUPERVISOR_FULL');
    assert.equal((await Internship.findById(id)).status, 'Pending approval');

    await review(officer, id, { decision: 'Approve' }).expect(200);
    const assign = (supervisor) => api.patch(`/api/internships/${id}/supervisor`).set(as(officer)).send({ facultySupervisor: supervisor });
    await assign(String(student._id)).expect(400);
    assert.equal((await assign(await supervisorId('second@uni.example')).expect(200)).body.data.status, 'Awaiting agreement');
    await FacultyProfile.updateOne({ user: await supervisorId() }, { maxInterns: 2 });
    const replaced = (await assign(await supervisorId()).expect(200)).body.data;
    assert.equal(replaced.status, 'Awaiting agreement');
    assert.equal(replaced.facultySupervisor.email, 'faculty@uni.example');
  });

  test('cancelling frees the seat, and unlisted changes are refused', async () => {
    const { officer, vacancy, id } = await placement();
    const change = (status, comment = 'Student left') =>
      api.patch(`/api/internships/${id}/status`).set(as(officer)).send({ status, comment });
    await change('Active').expect(409);
    await change('Passed').expect(409);
    await change('Cancelled', '').expect(400);
    await change('Cancelled').expect(200);
    assert.equal((await Vacancy.findById(vacancy._id)).filledSeats, 0);
    await change('Cancelled').expect(409);
    await Internship.updateOne({ _id: id }, { status: 'Under evaluation' });
    await change('Cancelled').expect(409);
  });

  test('the officer records the paper forms', async () => {
    const { officer, id } = await placement();
    const res = await api.patch(`/api/internships/${id}/office-checks`).set(as(officer)).send({ consentReceived: true, status: 'Active' }).expect(200);
    assert.equal(res.body.data.consentReceived, true);
    assert.equal(res.body.data.registrationReceived, false);
    assert.equal(res.body.data.status, 'Pending approval');
  });
});

describe('self-arranged placement', () => {
  test('approval creates the host company, invites its contact and withdraws applications', async () => {
    const officer = await h.officer();
    const recruiter = await h.approvedRecruiter(officer);
    const student = await h.readyStudent();
    const vacancy = await h.vacancy(recruiter.token);
    const application = await h.offered(student, recruiter.token, vacancy._id);
    const { id } = (await send(student).expect(201)).body.data;

    // While the request waits, applications stay open but no offer can be accepted.
    assert.equal((await Application.findById(application)).status, 'Offered');
    assert.equal((await h.setStatus(student, application, 'Accepted').expect(409)).body.error.code, 'INTERNSHIP_IN_PROGRESS');
    assert.equal(await Company.countDocuments(), 1);

    assert.ok((await review(officer, id, { decision: 'Approve' }).expect(400)).body.error.fields.registrationNo);
    await h.faculty(officer);
    const approved = await review(officer, id, { decision: 'Approve', facultySupervisor: await supervisorId(), ...NUMBER }).expect(200);
    assert.equal(approved.body.data.status, 'Awaiting agreement');
    assert.equal((await Application.findById(application)).status, 'Withdrawn');
    const host = await Company.findOne({ name: 'Small Host' });
    assert.equal(host.status, 'Approved');
    assert.equal(host.registrationNo, '555551');

    const mail = h.outbox.find((m) => m.to === 'host@small.example');
    assert.match(mail.link, /for=company/);
    const token = new URL(mail.link).searchParams.get('token');
    const accept = (body) => api.post('/api/auth/accept-invite').send({ token, password: h.PASSWORD, designation: 'Owner', ...body });
    assert.ok((await accept({}).expect(400)).body.error.fields.phone);
    await accept({ phone: '0300 1111111' }).expect(200);
    const contact = await h.login('host@small.example');
    assert.equal((await api.get('/api/internships').set(as(contact)).expect(200)).body.data.length, 1);
    await h.vacancy(contact); // the officer checked this company, so it can post too
    const people = (await api.get('/api/invitations').set(as(officer))).body.data;
    assert.deepEqual(people.map((p) => p.role).sort(), ['Company', 'Faculty']);
  });

  test('a host that already has an account is linked after a confirmation', async () => {
    const officer = await h.officer();
    const { token, company } = await h.approvedRecruiter(officer);
    const { id } = (await send(await h.readyStudent()).expect(201)).body.data;
    const number = { registrationType: 'NTN', registrationNo: '1234567-8' };
    assert.equal((await review(officer, id, { decision: 'Approve', ...number }).expect(409)).body.error.code, 'CONFIRM_LINK');
    await review(officer, id, { decision: 'Approve', ...number, linkCompany: true }).expect(200);
    assert.equal(await Company.countDocuments(), 1);
    const [seen] = (await api.get('/api/internships').set(as(token)).expect(200)).body.data;
    assert.equal(seen.companyName, company.name);
    assert.equal(seen.host, undefined);
  });

  test('a contact who has another account is refused, and nothing is saved', async () => {
    const officer = await h.officer();
    await h.approvedRecruiter(officer);
    const student = await h.readyStudent();
    const { id } = (await send(student, { contactEmail: 'hr@company.example' }).expect(201)).body.data;
    const res = await review(officer, id, { decision: 'Approve', ...NUMBER }).expect(409);
    assert.match(res.body.error.message, /Invented Soft/);
    assert.equal(await Company.countDocuments(), 1);
    assert.equal((await Internship.findById(id)).status, 'Pending approval');
  });

  test('wrong dates, the student\'s own email and a second request are refused', async () => {
    const student = await h.readyStudent();
    assert.ok((await send(student, { endDate: addDays(today(), 10 + 40) }).expect(400)).body.error.fields.endDate);
    assert.ok((await send(student, { contactEmail: 'fa23-bcs-001@isbstudent.comsats.edu.pk' }).expect(400)).body.error.fields.contactEmail);
    assert.ok((await send(student, { startDate: '2027-02-31' }).expect(400)).body.error.fields.startDate);
    const both = await Promise.all([send(student), send(student)]);
    assert.deepEqual(both.map((r) => r.status).sort(), [201, 409]);
  });

  test('a refused request leaves no company behind', async () => {
    const officer = await h.officer();
    const { id } = (await send(await h.readyStudent()).expect(201)).body.data;
    await review(officer, id, { decision: 'Reject', comment: 'Not technical' }).expect(200);
    assert.equal(await Company.countDocuments(), 0);
    assert.equal(h.outbox.some((m) => m.to === 'host@small.example'), false);
  });
});
