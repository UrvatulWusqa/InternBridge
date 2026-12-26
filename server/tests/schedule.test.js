const { test } = require('node:test');
const assert = require('node:assert/strict');
const { schedule, evaluationDue } = require('../src/services/scheduleService');
const { addDays } = require('../src/services/dateService');

const due = (plan, type) => plan.documents.filter((d) => d.type === type).map((d) => d.due);

test('due dates of an 8-week internship', () => {
  const dates = { startDate: '2026-11-09', endDate: '2027-01-03' };
  const plan = schedule(dates);
  assert.deepEqual(due(plan, 'proposal'), ['2026-11-16']);
  assert.deepEqual(due(plan, 'progress'), ['2026-11-30', '2026-12-21']);
  assert.deepEqual([due(plan, 'summary'), due(plan, 'finalReport')], [['2027-01-10'], ['2027-01-10']]);
  assert.equal(evaluationDue(dates), '2027-01-10');
  assert.equal(plan.logs.length, 8);
  assert.deepEqual(plan.logs[6], { week: 7, start: '2026-12-21', end: '2026-12-27', opens: '2026-12-21', due: '2026-12-28' });
});

test('due dates of a 6-week internship', () => {
  const plan = schedule({ startDate: '2027-02-01', endDate: '2027-03-14' });
  assert.deepEqual(due(plan, 'progress'), ['2027-02-22', '2027-03-15']);
  assert.deepEqual(due(plan, 'finalReport'), ['2027-03-21']);
  assert.equal(plan.logs.length, 6);
  assert.equal(plan.logs[5].end, '2027-03-14');
});

test('days after the last full week need no log', () => {
  const startDate = '2027-02-01';
  assert.equal(schedule({ startDate, endDate: addDays(startDate, 47) }).logs.length, 6);
  assert.equal(schedule({ startDate, endDate: addDays(startDate, 48) }).logs.length, 7);
});
