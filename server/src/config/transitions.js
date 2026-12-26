// Allowed status changes. Each entry reads: from -> { to: who may do it }.
// "system" marks a change that follows another action, such as verifying an email.
// A list means that more than one actor may do it.
const company = {
  'Email unverified': { 'Pending review': 'system' },
  'Pending review': { Approved: 'officer', 'More info needed': 'officer', Rejected: 'officer' },
  'More info needed': { 'Pending review': 'recruiter' },
  Approved: { Suspended: 'officer' },
  Suspended: { Approved: 'officer' },
  Rejected: {}
};

const vacancy = {
  Draft: { Open: 'recruiter' },
  Open: { Closed: 'recruiter' },
  Closed: { Open: 'recruiter' }
};

const application = {
  Applied: { Shortlisted: 'recruiter', Rejected: 'recruiter', Withdrawn: 'student' },
  Shortlisted: { Interview: 'recruiter', Offered: 'recruiter', Rejected: 'recruiter', Withdrawn: 'student' },
  Interview: { Offered: 'recruiter', Rejected: 'recruiter', Withdrawn: 'student' },
  Offered: { Accepted: 'student', Declined: 'student', Withdrawn: 'student' },
  Accepted: {},
  Rejected: {},
  Declined: {},
  Withdrawn: {}
};

const internship = {
  'Pending approval': { 'Awaiting supervisor': 'officer', Rejected: 'officer', Cancelled: 'officer' },
  'Awaiting supervisor': { 'Awaiting agreement': 'officer', Cancelled: 'officer' },
  'Awaiting agreement': { Active: 'system', Cancelled: 'officer' },
  Active: { 'Documents due': 'system', Cancelled: 'officer' },
  'Documents due': { 'Under evaluation': ['system', 'officer'], Cancelled: 'officer' },
  'Under evaluation': { Passed: 'system', Failed: 'system' },
  Passed: {},
  Failed: {},
  Rejected: {},
  Cancelled: {}
};

// A student can have only one internship in one of these statuses.
const IN_PROGRESS = [
  'Pending approval', 'Awaiting supervisor', 'Awaiting agreement', 'Active', 'Documents due', 'Under evaluation'
];
// An application in one of these can still change.
const OPEN_APPLICATION = ['Applied', 'Shortlisted', 'Interview', 'Offered'];

module.exports = { company, vacancy, application, internship, IN_PROGRESS, OPEN_APPLICATION };
