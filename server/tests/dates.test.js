const { test, describe, afterEach } = require('node:test');
const assert = require('node:assert/strict');
require('./helpers'); // sets a distant time zone for the whole process
const dates = require('../src/services/dateService');

const realNow = dates.clock.now;
afterEach(() => { dates.clock.now = realNow; });

describe('dates in Pakistan', () => {
  test('today changes at midnight in Karachi, not on this computer', () => {
    dates.clock.now = () => Date.parse('2026-12-26T18:59:59Z');
    assert.equal(dates.today(), '2026-12-26');
    dates.clock.now = () => Date.parse('2026-12-26T19:00:00Z');
    assert.equal(dates.today(), '2026-12-27');
  });

  test('six weeks is 42 days, counting both ends', () => {
    dates.clock.now = () => Date.parse('2026-11-01T08:00:00Z');
    assert.equal(dates.lengthInDays('2026-11-09', '2026-12-20'), 42);
    assert.equal(dates.checkPeriod({ startDate: '2026-11-09', endDate: '2026-12-20' }), null);
    assert.ok(dates.checkPeriod({ startDate: '2026-11-09', endDate: '2026-12-19' }).endDate);
    assert.ok(dates.checkPeriod({ startDate: '2026-10-31', endDate: '2026-12-31' }).startDate);
  });

  test('impossible days are refused', () => {
    assert.equal(dates.isDay('2027-02-28'), true);
    for (const wrong of ['2027-02-29', '2027-13-01', '27-01-01', 'soon']) assert.equal(dates.isDay(wrong), false);
    assert.equal(dates.addDays('2026-12-31', 1), '2027-01-01');
  });
});
