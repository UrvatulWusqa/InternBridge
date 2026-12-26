const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const Application = require('../src/models/Application');
const Internship = require('../src/models/Internship');
const Vacancy = require('../src/models/Vacancy');
const transitions = require('../src/config/transitions');
const { today, addDays } = require('../src/services/dateService');

const { api, as, setStatus, offerFields } = h;
h.useDatabase();

test('every application status change follows the list exactly', async () => {
  const { token } = await h.approvedRecruiter(await h.officer());
  const student = await h.readyStudent();
  const { id } = await h.apply(student, (await h.vacancy(token, { seats: 50 }))._id);
  const statuses = Object.keys(transitions.application);
  for (const from of statuses) {
    for (const to of statuses) {
      for (const [role, who] of [['student', student], ['recruiter', token]]) {
        await Internship.deleteMany({});
        await Application.updateOne({ _id: id }, { status: from, offer: offerFields() });
        const res = await setStatus(who, id, to, { offer: offerFields(), confirmExtraOffer: true });
        const actor = transitions.application[from][to];
        const expected = !actor ? 409 : actor === role ? 200 : 403;
        assert.equal(res.status, expected, `${role}: ${from} -> ${to} ${JSON.stringify(res.body.error)}`);
        assert.equal((await Application.findById(id)).status, expected === 200 ? to : from);
      }
    }
  }
});

describe('offers', () => {
  test('an offer needs every detail and at least 42 days', async () => {
    const { token } = await h.approvedRecruiter(await h.officer());
    const { id } = await h.apply(await h.readyStudent(), (await h.vacancy(token))._id);
    await setStatus(token, id, 'Shortlisted').expect(200);

    const empty = await setStatus(token, id, 'Offered').expect(400);
    for (const field of ['startDate', 'endDate', 'mode', 'hoursPerWeek', 'siteSupervisor.name', 'siteSupervisor.email']) {
      assert.ok(empty.body.error.fields[`offer.${field}`], field);
    }
    const short = await setStatus(token, id, 'Offered', { offer: offerFields({ endDate: addDays(today(), 7 + 40) }) }).expect(400);
    assert.match(short.body.error.fields.endDate, /6 weeks/);
    await setStatus(token, id, 'Offered', { offer: offerFields({ startDate: addDays(today(), -1) }) }).expect(400);
    await setStatus(token, id, 'Offered', { offer: offerFields() }).expect(200);
    assert.match(h.outbox.at(-1).subject, /Offer/);
  });

  test('more offers than free seats need a confirmation', async () => {
    const { token } = await h.approvedRecruiter(await h.officer());
    const { _id } = await h.vacancy(token, { seats: 1 });
    await h.offered(await h.readyStudent(1), token, _id);
    const { id } = await h.apply(await h.readyStudent(2), _id);
    await setStatus(token, id, 'Shortlisted').expect(200);
    const warned = await setStatus(token, id, 'Offered', { offer: offerFields() }).expect(409);
    assert.equal(warned.body.error.code, 'CONFIRM_EXTRA_OFFER');
    assert.match(warned.body.error.message, /first student to accept gets the seat/);
    await setStatus(token, id, 'Offered', { offer: offerFields(), confirmExtraOffer: true }).expect(200);
  });

  test('a suspended company cannot send an offer, and its offer cannot be accepted', async () => {
    const officer = await h.officer();
    const { token, company } = await h.approvedRecruiter(officer);
    const { _id } = await h.vacancy(token, { seats: 2 });
    const student = await h.readyStudent(1);
    const id = await h.offered(student, token, _id);
    const other = await h.apply(await h.readyStudent(2), _id);
    await setStatus(token, other.id, 'Shortlisted').expect(200);
    const review = (status) => api.post(`/api/companies/${company._id}/review`).set(as(officer)).send({ status, comment: 'x' }).expect(200);
    await review('Suspended');
    await setStatus(token, other.id, 'Offered', { offer: offerFields() }).expect(409);
    assert.equal((await setStatus(student, id, 'Accepted').expect(409)).body.error.code, 'COMPANY_SUSPENDED');
    await review('Approved');
    await setStatus(student, id, 'Accepted').expect(200);
  });
});

describe('accepting an offer', () => {
  test('it withdraws the other applications, fills the seat and creates the internship', async () => {
    const { token } = await h.approvedRecruiter(await h.officer());
    const student = await h.readyStudent();
    const first = await h.vacancy(token);
    const second = await h.vacancy(token, { title: 'Second' });
    const third = await h.vacancy(token, { title: 'Third' });
    const id = await h.offered(student, token, first._id);
    const applied = await h.apply(student, second._id);
    const rejected = await h.apply(student, third._id);
    await setStatus(token, rejected.id, 'Rejected').expect(200);

    await setStatus(student, id, 'Accepted').expect(200);
    const status = async (key) => (await Application.findById(key)).status;
    assert.equal(await status(id), 'Accepted');
    assert.equal(await status(applied.id), 'Withdrawn');
    assert.equal(await status(rejected.id), 'Rejected');
    const [internship] = (await api.get('/api/internships').set(as(student)).expect(200)).body.data;
    assert.equal(internship.status, 'Pending approval');
    assert.equal(internship.role, 'Web Intern');
    assert.equal(internship.days, 42);
    assert.equal(internship.siteSupervisor.name, 'Site Boss');
    const vacancy = (await api.get(`/api/vacancies/${first._id}`).set(as(token))).body.data;
    assert.equal(vacancy.shownStatus, 'Closed, full');

    const fourth = await h.vacancy(token, { title: 'Fourth' });
    assert.equal((await api.post('/api/applications').set(as(student)).send({ vacancy: fourth._id }).expect(409)).body.error.code,
      'INTERNSHIP_IN_PROGRESS');
  });

  test('two students cannot take the last seat', async () => {
    const { token } = await h.approvedRecruiter(await h.officer());
    const { _id } = await h.vacancy(token);
    const [a, b] = [await h.readyStudent(1), await h.readyStudent(2)];
    const [idA, idB] = [await h.offered(a, token, _id), await h.offered(b, token, _id)];
    const results = await Promise.all([setStatus(a, idA, 'Accepted'), setStatus(b, idB, 'Accepted')]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.equal(results.find((r) => r.status === 409).body.error.code, 'VACANCY_FULL');
    assert.equal((await Vacancy.findById(_id)).filledSeats, 1);
    assert.equal(await Internship.countDocuments(), 1);
    assert.equal(await Application.countDocuments({ status: 'Offered' }), 1);
  });

  test('one student cannot accept two offers at the same moment', async () => {
    const { token } = await h.approvedRecruiter(await h.officer());
    const student = await h.readyStudent();
    const vacancies = [await h.vacancy(token), await h.vacancy(token, { title: 'Second' })];
    const ids = [];
    for (const v of vacancies) ids.push(await h.offered(student, token, v._id));
    const results = await Promise.all(ids.map((id) => setStatus(student, id, 'Accepted')));
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.equal(await Internship.countDocuments(), 1);
    assert.equal((await Vacancy.find()).reduce((sum, v) => sum + v.filledSeats, 0), 1);
  });

  test('if a step fails, nothing is saved', async () => {
    const { token } = await h.approvedRecruiter(await h.officer());
    const student = await h.readyStudent();
    const { _id } = await h.vacancy(token);
    const id = await h.offered(student, token, _id);
    const other = await h.apply(student, (await h.vacancy(token, { title: 'Second' }))._id);
    const create = Internship.create;
    Internship.create = () => { throw new Error('invented failure'); };
    const log = console.error;
    console.error = () => {};
    try {
      await setStatus(student, id, 'Accepted').expect(500);
    } finally {
      Internship.create = create;
      console.error = log;
    }
    assert.equal((await Application.findById(id)).status, 'Offered');
    assert.equal((await Application.findById(other.id)).status, 'Applied');
    assert.equal((await Vacancy.findById(_id)).filledSeats, 0);
  });
});
