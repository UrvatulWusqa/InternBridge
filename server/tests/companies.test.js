const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const h = require('./helpers');
const Company = require('../src/models/Company');
const transitions = require('../src/config/transitions');

const { api, as, PDF } = h;
h.useDatabase();

const review = (token, id, status, extra = {}) =>
  api.post(`/api/companies/${id}/review`).set(as(token))
    .send({ status, comment: 'A reason', confirmPermanent: true, ...extra });

const details = { name: 'Invented Soft', registrationType: 'NTN', registrationNo: '1234567-8', website: 'https://company.example' };

describe('company review', () => {
  test('every status change follows the list exactly', async () => {
    const officer = await h.officer();
    const { company } = await h.recruiter();
    const statuses = Object.keys(transitions.company);
    const officerMoves = {
      'Pending review': ['Approved', 'More info needed', 'Rejected'], Approved: ['Suspended'], Suspended: ['Approved']
    };
    for (const from of statuses) {
      for (const to of statuses) {
        await Company.updateOne({ _id: company._id }, { status: from });
        const res = await review(officer, company._id, to);
        const allowed = officerMoves[from]?.includes(to);
        // "More info needed" -> "Pending review" exists, but belongs to the recruiter.
        const expected = allowed ? 200 : from === 'More info needed' && to === 'Pending review' ? 403 : 409;
        const expectedOrSystem = from === 'Email unverified' && to === 'Pending review' ? 403 : expected;
        assert.equal(res.status, expectedOrSystem, `${from} -> ${to}`);
        assert.equal((await Company.findById(company._id)).status, allowed ? to : from);
      }
    }
  });

  test('rejection needs a reason and a confirmation', async () => {
    const officer = await h.officer();
    const { company } = await h.recruiter();
    const unconfirmed = await review(officer, company._id, 'Rejected', { confirmPermanent: false }).expect(400);
    assert.equal(unconfirmed.body.error.code, 'CONFIRM_REJECTION');
    assert.match(unconfirmed.body.error.message, /More info needed/);
    assert.ok((await review(officer, company._id, 'Rejected', { comment: '' }).expect(400)).body.error.fields.comment);
    assert.equal((await Company.findOne()).status, 'Pending review');
    await review(officer, company._id, 'Rejected').expect(200);
    assert.match(h.outbox.at(-1).text, /A reason/);
  });

  test('a decision is recorded with its author, and two at once give one result', async () => {
    const officer = await h.officer();
    const { company } = await h.recruiter();
    const results = await Promise.all([review(officer, company._id, 'Approved'), review(officer, company._id, 'Rejected')]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    const saved = await Company.findOne();
    assert.equal(saved.reviewHistory.length, 2); // email verified, then one decision
    assert.ok(saved.reviewHistory.at(-1).by);
  });

  test('the officer is warned about a free email address', async () => {
    const officer = await h.officer();
    await h.recruiter({ email: 'someone@gmail.com' });
    await h.recruiter({ registrationNo: '7654321' });
    const { data } = (await api.get('/api/companies?status=Pending review').set(as(officer)).expect(200)).body;
    assert.deepEqual(Object.fromEntries(data.map((c) => [c.contact.email, c.contact.freeEmail])),
      { 'someone@gmail.com': true, 'hr@company.example': false });
  });
});

describe('company details', () => {
  test('replying to "More info needed" returns the company to review and replaces the document', async () => {
    const officer = await h.officer();
    const { token, company } = await h.recruiter();
    await review(officer, company._id, 'More info needed').expect(200);
    const res = await api.put(`/api/companies/${company._id}`).set(as(token))
      .field({ ...details, name: 'Corrected Name', reply: 'Fixed' }).attach('document', PDF, 'new.pdf').expect(200);
    assert.equal(res.body.data.status, 'Pending review');
    assert.equal(res.body.data.name, 'Corrected Name');
    assert.equal(res.body.data.reviewHistory.at(-1).comment, 'Fixed');
    assert.equal(await mongoose.connection.db.collection('files.files').countDocuments(), 1);
  });

  test('after approval only the website can change', async () => {
    const officer = await h.officer();
    const { token, company } = await h.recruiter();
    await review(officer, company._id, 'Approved').expect(200);
    const put = (body) => api.put(`/api/companies/${company._id}`).set(as(token)).send({ ...details, ...body });
    await put({ name: 'Another Company' }).expect(409);
    const res = await put({ website: 'https://new.example' }).expect(200);
    assert.equal(res.body.data.website, 'https://new.example');
    assert.equal(res.body.data.status, 'Approved');
  });

  test('a status sent with the details is ignored', async () => {
    const { token, company } = await h.recruiter();
    const res = await api.put(`/api/companies/${company._id}`).set(as(token)).send({ ...details, status: 'Approved' }).expect(200);
    assert.equal(res.body.data.status, 'Pending review');
  });

  test('a rejected or suspended company cannot be edited', async () => {
    const { token, company } = await h.recruiter();
    for (const status of ['Rejected', 'Suspended']) {
      await Company.updateOne({}, { status });
      await api.put(`/api/companies/${company._id}`).set(as(token)).send(details).expect(409);
    }
  });
});

describe('company document', () => {
  test('wrong, fake, oversized and missing files are refused', async () => {
    const cases = [
      [PDF, 'licence.exe'],
      [Buffer.from('not really a pdf'), 'fake.pdf'],
      [Buffer.concat([PDF, Buffer.alloc(1024 * 1024)]), 'big.pdf'],
      [null]
    ];
    for (const [content, name] of cases) {
      const res = await h.registerRecruiter({}, content, name).expect(400);
      assert.ok(res.body.error.fields.document, name);
    }
    assert.equal(await Company.countDocuments(), 0);
    assert.equal(await mongoose.connection.db.collection('files.files').countDocuments(), 0);
  });
});
