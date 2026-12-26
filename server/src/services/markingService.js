const marking = require('../config/marking');

const sum = (numbers) => numbers.reduce((total, n) => total + n, 0);

/** Field errors for the marks of one evaluation. A draft may leave marks empty. */
function checkScores(type, scores, { draft, submitted }) {
  const errors = {};
  for (const { key, min, max, step, from } of marking[type]) {
    const score = scores?.[key];
    const missing = score === undefined || score === null;
    if (missing && draft) continue;
    if (missing) errors[`scores.${key}`] = type === 'company' ? 'Choose a rating' : 'Enter the marks';
    else if (typeof score !== 'number' || score < min || score > max || score % step !== 0) {
      errors[`scores.${key}`] = `Enter ${min} to ${max}${step < 1 ? ', in half marks' : ''}`;
    } else if (!draft && from && score > 0 && !from.some((kind) => submitted.has(kind))) {
      errors[`scores.${key}`] = 'Nothing was submitted, so this must be 0';
    }
  }
  return Object.keys(errors).length ? errors : null;
}

/** Keeps only the marks that belong to this evaluation. */
const pickScores = (type, scores) =>
  Object.fromEntries(marking[type].map(({ key }) => [key, scores?.[key]]).filter(([, score]) => typeof score === 'number'));
const totalOf = (type, scores) => sum(marking[type].map(({ key }) => scores[key] ?? 0));
const maxOf = (type) => sum(marking[type].map(({ max }) => max));

/** The total is not rounded, so 59.5 fails. */
function resultOf({ company, faculty, office }) {
  const total = company + faculty + office;
  return { company, faculty, office, total, status: total >= marking.PASS_MARK ? 'Passed' : 'Failed' };
}

module.exports = { checkScores, pickScores, totalOf, maxOf, resultOf };
