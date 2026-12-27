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
    .send({ status, comment: 'A reason', confirmPermanent: true, items: [{ key: 'website' }], ...extra });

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

  test('an approval keeps every check, done or not, and only the officer sees them', async () => {
    const officer = await h.officer();
    const { token, company } = await h.recruiter();
    const done = ['Document matches the company name'];
    await review(officer, company._id, 'Approved', { checks: ['Invented check'] }).expect(400);
    await review(officer, company._id, 'Approved', { checks: 'x' }).expect(400);
    const { data } = (await review(officer, company._id, 'Approved', { checks: done }).expect(200)).body;
    const { checks } = data.reviewHistory.at(-1);
    assert.equal(checks.length, 4);
    assert.deepEqual(checks.filter((c) => c.done).map((c) => c.label), done);
    for (const url of ['/api/companies', `/api/companies/${company._id}`]) {
      const seen = JSON.stringify((await api.get(url).set(as(token)).expect(200)).body);
      assert.ok(seen.includes('Approved') && !seen.includes('"checks"'), url);
    }
    // Suspending and approving again is not a new review.
    await review(officer, company._id, 'Suspended').expect(200);
    await review(officer, company._id, 'Approved').expect(200);
    const saved = (await api.get(`/api/companies/${company._id}`).set(as(officer)).expect(200)).body.data;
    assert.equal(saved.reviewHistory.filter((entry) => entry.checks).length, 1);
  });

  test('approving without any tick saves all checks as not done', async () => {
    const officer = await h.officer();
    const { company } = await h.recruiter();
    const { data } = (await review(officer, company._id, 'Approved').expect(200)).body;
    assert.deepEqual(data.reviewHistory.at(-1).checks.map((c) => c.done), [false, false, false, false]);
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
  test('replying to an old request without items returns the company to review and replaces the document', async () => {
    const officer = await h.officer();
    const { token, company } = await h.recruiter();
    // Requests from before the list of items existed have only a message.
    await Company.updateOne({}, { status: 'More info needed', $push: { reviewHistory: { to: 'More info needed', comment: 'Old message' } } });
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

describe('requested information', () => {
  const reply = (token, id, fields, files = {}) => {
    const req = api.post(`/api/companies/${id}/reply`).set(as(token));
    for (const [key, value] of Object.entries(fields)) req.field(key, value);
    for (const [key, name] of Object.entries(files)) req.attach(key, PDF, name);
    return req;
  };
  const everything = [
    { key: 'document', note: 'The stamp is not readable' }, { key: 'additionalDocument', detail: 'Tax certificate' }, { key: 'registrationNo' },
    { key: 'name' }, { key: 'website' }, { key: 'contact' }, { key: 'other', detail: 'Office address', note: 'With the city' }
  ];
  const answers = {
    registrationType: 'SECP', registrationNo: '99-88776', name: 'New Name', website: 'https://new.example',
    contactName: 'New Person', designation: 'Director', phone: '0300 1112223', other: 'Street 1, Islamabad', message: 'All done'
  };
  async function asked(items) {
    const officer = await h.officer();
    const { token, company } = await h.recruiter();
    await review(officer, company._id, 'More info needed', { items, comment: '' }).expect(200);
    return { officer, token, id: company._id };
  }
  const notifications = async (token) => (await api.get('/api/notifications').set(as(token)).expect(200)).body.data.items;

  test('the officer has to say what is needed', async () => {
    const officer = await h.officer();
    const { company } = await h.recruiter();
    const cases = [
      [undefined, 'items'], [[], 'items'], [[{ key: 'password' }], 'items'], [[{ key: 'name' }, { key: 'name' }], 'items'], [['name'], 'items'], [[null], 'items'],
      [[{ key: 'additionalDocument', detail: ' ' }], 'additionalDocument.detail'], [[{ key: 'other' }], 'other.detail'],
      [[{ key: 'name', note: 'x'.repeat(501) }], 'name.note']
    ];
    for (const [items, field] of cases) {
      const res = await review(officer, company._id, 'More info needed', { items }).expect(400);
      assert.ok(res.body.error.fields[field], JSON.stringify(items));
    }
    assert.equal((await Company.findOne()).status, 'Pending review');
  });

  test('the company is told what is needed, by notification and email', async () => {
    const { token } = await asked(everything);
    const [notice] = await notifications(token);
    const { subject, list } = h.outbox.at(-1);
    assert.equal(subject, 'Invented Soft: More info needed');
    assert.equal(list.length, 7);
    assert.equal(list[1], 'Additional document: Tax certificate');
    assert.equal(list[6], 'Other: Office address. Note: With the city');
    for (const line of list) assert.ok(notice.message.includes(line), line);
    assert.equal(notice.link, '/recruiter/company');
  });

  test('a full answer returns the company to review and keeps the old values', async () => {
    const { officer, token, id } = await asked(everything);
    const oldFile = (await Company.findOne()).documentFile;
    const { data } = (await reply(token, id, answers, { document: 'clear.pdf', additionalDocument: 'tax.pdf' }).expect(200)).body;
    assert.equal(data.status, 'Pending review');
    assert.deepEqual([data.name, data.registrationType, data.registrationNo, data.website], ['New Name', 'SECP', '9988776', 'https://new.example']);
    assert.deepEqual([data.contact.name, data.contact.designation, data.contact.phone], ['New Person', 'Director', '0300 1112223']);

    const { reviewHistory } = (await api.get(`/api/companies/${id}`).set(as(officer)).expect(200)).body.data;
    assert.deepEqual(reviewHistory.map((entry) => entry.to), ['Pending review', 'More info needed', 'Pending review']);
    assert.equal(reviewHistory[1].items.length, 7); // The request itself stays as it was.
    const last = reviewHistory[2];
    const byKey = Object.fromEntries(last.items.map((item) => [item.key, item]));
    assert.equal(last.comment, 'All done');
    assert.deepEqual([byKey.name.old, byKey.name.answer], ['Invented Soft', 'New Name']);
    assert.deepEqual([byKey.registrationNo.old, byKey.registrationNo.answer], ['NTN 12345678', 'SECP 9988776']);
    assert.deepEqual([byKey.contact.old, byKey.contact.answer], ['Test Recruiter, HR Manager, +92 300 0000000', 'New Person, Director, 0300 1112223']);
    assert.deepEqual([byKey.other.detail, byKey.other.answer], ['Office address', 'Street 1, Islamabad']);
    assert.deepEqual([byKey.document.oldFile, byKey.document.file], [String(oldFile), data.documentFile]);

    const files = [byKey.document.oldFile, byKey.document.file, byKey.additionalDocument.file];
    const other = await h.recruiter({ email: 'hr@other.example', registrationNo: '7654321' });
    for (const file of files) {
      await api.get(`/api/files/${file}`).set(as(officer)).expect(200);
      await api.get(`/api/files/${file}`).set(as(token)).expect(200);
      await api.get(`/api/files/${file}`).set(as(other.token)).expect(404);
    }
    const notice = (await notifications(officer)).find((n) => /answered/.test(n.message));
    assert.match(notice.message, /New Name answered/);
    assert.equal(notice.link, `/officer/companies/${id}`);
  });

  test('every requested item is needed, and nothing else is accepted', async () => {
    const { token, id } = await asked([{ key: 'website' }, { key: 'additionalDocument', detail: 'Tax certificate' }]);
    const refused = async (fields, files, field) => {
      const res = await reply(token, id, fields, files).expect(400);
      assert.ok(res.body.error.fields[field], field);
    };
    const website = 'https://new.example';
    await refused({ website }, {}, 'additionalDocument');
    await refused({ website: '' }, { additionalDocument: 'tax.pdf' }, 'website');
    await refused({ website: 'not a site' }, { additionalDocument: 'tax.pdf' }, 'website');
    await refused({ website, name: 'Sneaky' }, { additionalDocument: 'tax.pdf' }, 'name');
    await refused({ website }, { additionalDocument: 'tax.pdf', document: 'other.pdf' }, 'document');
    await refused({ website }, { additionalDocument: 'tax.exe' }, 'additionalDocument');
    const saved = await Company.findOne();
    assert.deepEqual([saved.status, saved.name, saved.website], ['More info needed', 'Invented Soft', 'https://company.example']);
    assert.equal(await mongoose.connection.db.collection('files.files').countDocuments(), 1);
    await reply(token, id, { website }, { additionalDocument: 'tax.pdf' }).expect(200);
    await reply(token, id, { website }, { additionalDocument: 'tax.pdf' }).expect(409);
  });

  test('fields that were not requested stay locked, also after the answer', async () => {
    const { officer, token, id } = await asked([{ key: 'website' }]);
    const put = () => api.put(`/api/companies/${id}`).set(as(token)).send({ ...details, name: 'Sneaky' });
    const contact = () => api.put('/api/profile').set(as(token)).send({ name: 'Sneaky', designation: 'x', phone: '0300 0000000' });
    await put().expect(409);
    await contact().expect(409);
    await reply(token, id, { website: 'https://new.example' }).expect(200);
    await put().expect(409);
    await contact().expect(409);
    // The officer can ask again, and approve after that.
    await review(officer, id, 'More info needed', { items: [{ key: 'name' }] }).expect(200);
    await reply(token, id, { name: 'Third Name' }).expect(200);
    await review(officer, id, 'Approved').expect(200);
    await contact().expect(200);
    assert.equal((await Company.findOne()).reviewHistory.length, 6);
  });

  test('a number that belongs to another company changes nothing', async () => {
    const { token, id } = await asked([{ key: 'registrationNo' }, { key: 'contact' }]);
    await h.recruiter({ email: 'hr@other.example', registrationNo: '7654321' });
    const { contactName, designation, phone } = answers;
    const res = await reply(token, id, { registrationType: 'NTN', registrationNo: '7654321', contactName, designation, phone }).expect(409);
    assert.ok(res.body.error.fields.registrationNo);
    const { data } = (await api.get(`/api/companies/${id}`).set(as(token)).expect(200)).body;
    assert.deepEqual([data.status, data.registrationNo, data.contact.name], ['More info needed', '12345678', 'Test Recruiter']);
  });

  test('only the company itself can answer, and only when it was asked', async () => {
    const { officer, token, id } = await asked([{ key: 'website' }]);
    const other = await h.recruiter({ email: 'hr@other.example', registrationNo: '7654321' });
    const body = { website: 'https://new.example' };
    await reply(other.token, id, body).expect(404);
    await reply(other.token, other.company._id, body).expect(409);
    await reply(officer, id, body).expect(403);
    await api.post(`/api/companies/${id}/reply`).expect(401);
    // Two clicks at the same moment give one answer.
    const both = await Promise.all([reply(token, id, body), reply(token, id, body)]);
    assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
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
