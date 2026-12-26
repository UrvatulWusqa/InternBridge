// Allowed status changes. Each entry reads: from -> { to: who may do it }.
// "system" marks a change that follows another action, such as verifying an email.
const company = {
  'Email unverified': { 'Pending review': 'system' },
  'Pending review': { Approved: 'officer', 'More info needed': 'officer', Rejected: 'officer' },
  'More info needed': { 'Pending review': 'recruiter' },
  Approved: { Suspended: 'officer' },
  Suspended: { Approved: 'officer' },
  Rejected: {}
};

module.exports = { company };
