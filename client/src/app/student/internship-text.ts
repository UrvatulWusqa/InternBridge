import { InternshipStatus } from '../core/models';

/** What each status means for the student. */
export const internshipText: Record<InternshipStatus, { title: string; text: string }> = {
  'Pending approval': { title: 'Waiting for approval.', text: 'The Internship Office is checking your placement. Do not start before it is approved.' },
  'Awaiting supervisor': { title: 'Approved.', text: 'The Internship Office will assign your faculty supervisor next.' },
  'Awaiting agreement': { title: 'Supervisor assigned.', text: 'The agreement and both paper forms are needed before you start.' },
  Active: { title: 'Your internship is running.', text: 'Submit a log every week.' },
  'Documents due': { title: 'Your internship has ended.', text: 'Submit your final documents.' },
  'Under evaluation': { title: 'Your work is being marked.', text: 'The result appears when all marks are in.' },
  Passed: { title: 'You passed.', text: 'Open Result to see your marks.' },
  Failed: { title: 'You did not pass.', text: 'Open Result to see your marks.' },
  Completed: { title: 'Your internship is complete.', text: '' },
  Rejected: { title: 'This placement was not approved.', text: 'You can look for another one.' },
  Cancelled: { title: 'This internship was cancelled.', text: 'You can look for another one.' }
};
