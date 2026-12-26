const lower = (skill) => skill.trim().toLowerCase();

/** How many of the required skills a student has. Without required skills there is nothing to compare. */
function matchSkills(skills, required) {
  if (!required?.length) return null;
  const have = new Set((skills ?? []).map(lower));
  const missing = required.filter((skill) => !have.has(lower(skill)));
  return { score: Math.round(((required.length - missing.length) / required.length) * 100), missing };
}

/** "Testing" fits "Software testing", in either direction and in any case. */
const fitsField = (expertise, field) =>
  Boolean(field) && expertise.some((area) => lower(field).includes(lower(area)) || lower(area).includes(lower(field)));

module.exports = { matchSkills, fitsField };
