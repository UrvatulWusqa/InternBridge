const { addDays, lengthInDays, dayOf } = require('./dateService');

const numbers = (count) => Array.from({ length: count }, (_, i) => i + 1);

/** Everything a student has to submit, with the first day it is possible and the last day it is on time. */
function schedule({ startDate, endDate }) {
  const days = lengthInDays(startDate, endDate);
  const atTheEnd = { number: 1, opens: addDays(endDate, -6), due: addDays(endDate, 7) };
  return {
    documents: [
      { type: 'proposal', number: 1, opens: startDate, due: addDays(startDate, 7) },
      // One report for each full 3 weeks.
      ...numbers(Math.floor(days / 21)).map((number) => (
        { type: 'progress', number, opens: addDays(startDate, 21 * (number - 1)), due: addDays(startDate, 21 * number) })),
      { type: 'summary', ...atTheEnd },
      { type: 'finalReport', ...atTheEnd }
    ],
    // One log for each full week, due on the day after that week.
    logs: numbers(Math.floor(days / 7)).map((week) => {
      const start = addDays(startDate, 7 * (week - 1));
      return { week, start, end: addDays(start, 6), opens: start, due: addDays(start, 7) };
    })
  };
}

const evaluationDue = ({ endDate }) => addDays(endDate, 7);
const isLate = (submittedAt, due) => Boolean(submittedAt) && dayOf(submittedAt) > due;

module.exports = { schedule, evaluationDue, isLate };
