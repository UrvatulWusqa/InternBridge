// Some rules are also shown on the screens. These tests fail when the two sides stop saying the same.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { CATEGORIES, STUDENT_EMAIL_DOMAIN } = require('../src/config/constants');
const { progressFields, startForms } = require('../src/config/documents');
const requests = require('../src/config/companyRequests');
const marking = require('../src/config/marking');
const transitions = require('../src/config/transitions');

const client = (file) => fs.readFileSync(path.join(__dirname, '../../client/src/app', file), 'utf8');
const between = (text, start, end) => { const from = text.indexOf(start); return text.slice(from, text.indexOf(end, from + start.length)); };
const all = (text, pattern) => [...text.matchAll(pattern)].map((match) => match[1]);

test('the screens use the same lists and limits as the API', () => {
  const models = client('core/models.ts');
  for (const category of CATEGORIES) assert.ok(models.includes(`'${category}'`), category);
  assert.ok(client('shared/form-errors.ts').includes(`'${STUDENT_EMAIL_DOMAIN}'`));
  assert.deepEqual(all(between(client('shared/work.ts'), 'progressFields = [', '];'), /key: '(\w+)'/g), progressFields);
  for (const title of Object.values(startForms)) assert.ok(client('shared/work.ts').includes(`'${title}'`), title);
  assert.deepEqual(all(between(models, 'type RequestKey =', ';'), /'(\w+)'/g).sort(), Object.keys(requests).sort());
  const statuses = between(models, 'type InternshipStatus', ';');
  for (const status of Object.keys(transitions.internship)) assert.ok(statuses.includes(`'${status}'`), status);
});

test('the marks forms use the same lines and limits as the API', () => {
  assert.deepEqual(all(between(client('recruiter/evaluation-form.ts'), 'const CRITERIA = [', '];'), /key: '(\w+)'/g), marking.company.map((c) => c.key));
  const form = client('shared/marks-form.ts');
  const lines = (text) => [...text.matchAll(/key: '(\w+)', label: '[^']*', max: (\d+)/g)].map(([, key, max]) => [key, Number(max)]);
  assert.deepEqual(lines(between(form, 'faculty: [', ']')), marking.faculty.map((m) => [m.key, m.max]));
  assert.deepEqual(lines(between(form, 'office: [', ']')), marking.office.map((m) => [m.key, m.max]));
});
