const Internship = require('../models/Internship');
const { refreshAll } = require('./internshipService');

// A term is taken from the start date.
const TERMS = [
  { name: 'Spring', from: '01', to: '05' }, { name: 'Summer', from: '06', to: '08' }, { name: 'Fall', from: '09', to: '12' }
];
const termOf = (startDate) => {
  const [year, month] = startDate.split('-');
  return `${TERMS.find((t) => month >= t.from && month <= t.to).name} ${year}`;
};
/** First and last day of a term such as "Fall 2026", or null. Days are text, so "-31" works for every month. */
function rangeOf(term) {
  const [name, year] = String(term).split(' ');
  const found = TERMS.find((t) => t.name === name);
  return found && /^\d{4}$/.test(year) ? { $gte: `${year}-${found.from}-01`, $lte: `${year}-${found.to}-31` } : null;
}

const APPROVED = { $nin: ['Pending approval', 'Rejected', 'Cancelled'] };
const countBy = (field) => [
  { $group: { _id: field, count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } }, { $project: { _id: 0, label: '$_id', count: 1 } }
];

/** Counts approved placements by status, company and mode. */
async function overview(term) {
  await refreshAll(); // Statuses that depend on the date must be right before they are counted.
  const days = await Internship.distinct('startDate', { status: APPROVED });
  const terms = [...new Set(days.sort().reverse().map(termOf))];
  const chosen = terms.includes(term) ? term : undefined;
  const [counts] = await Internship.aggregate([
    { $match: { status: APPROVED, ...(chosen && { startDate: rangeOf(chosen) }) } },
    { $facet: {
      total: [{ $count: 'count' }],
      byStatus: countBy('$status'),
      byMode: countBy('$mode'),
      byCompany: [
        { $lookup: { from: 'companies', localField: 'company', foreignField: '_id', as: 'host' } },
        ...countBy({ $cond: [{ $eq: ['$source', 'Self-arranged'] }, 'Self-arranged', { $first: '$host.name' }] })
      ]
    } }
  ]);
  return { terms, term: chosen ?? '', total: counts.total[0]?.count ?? 0, byStatus: counts.byStatus, byCompany: counts.byCompany, byMode: counts.byMode };
}

module.exports = { overview, termOf };
