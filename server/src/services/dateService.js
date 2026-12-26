const { TIME_ZONE, MIN_INTERNSHIP_DAYS } = require('../config/constants');

// Days are handled as "YYYY-MM-DD" text. It has no time zone, and it sorts in date order.
const DAY_MS = 24 * 60 * 60 * 1000;
const clock = { now: () => Date.now() }; // The tests replace this to move to another day.

const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });

/** The day in Pakistan at a moment. */
const dayOf = (moment) => formatter.format(new Date(moment));
const today = () => dayOf(clock.now());

const addDays = (day, count) => new Date(Date.parse(day) + count * DAY_MS).toISOString().slice(0, 10);
/** Counts both the first and the last day. */
const lengthInDays = (start, end) => Math.round((Date.parse(end) - Date.parse(start)) / DAY_MS) + 1;

/** False for text such as "2027-02-31". */
const isDay = (text) =>
  /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text)) && addDays(text, 0) === text;

/** Field errors for the dates of an offer or a request. */
function checkPeriod({ startDate, endDate }) {
  if (startDate < today()) return { startDate: 'Choose today or a later date' };
  if (lengthInDays(startDate, endDate) < MIN_INTERNSHIP_DAYS) {
    return { endDate: `The internship must last at least 6 weeks. Choose ${addDays(startDate, MIN_INTERNSHIP_DAYS - 1)} or later` };
  }
  return null;
}

module.exports = { clock, dayOf, today, addDays, lengthInDays, isDay, checkPeriod };
