import { Internship, InternshipStatus } from '../core/models';

/** What each status means for the student. */
const texts: Record<InternshipStatus, { title: string; text: string }> = {
  'Pending approval': { title: 'Waiting for approval.', text: 'The Internship Office is checking your placement. Do not start before it is approved.' },
  'Awaiting supervisor': { title: 'Approved.', text: 'The Internship Office will assign your faculty supervisor next.' },
  'Awaiting agreement': { title: 'Supervisor assigned.', text: 'The Internship Office must approve your signed agreement and registration form before you start.' },
  Active: { title: 'Your internship is running.', text: 'Upload a log every week.' },
  'Documents due': { title: 'Your internship has ended.', text: 'Submit your final documents.' },
  'Under evaluation': { title: 'Your work is being marked.', text: 'The result appears when all marks are in.' },
  Passed: { title: 'You passed.', text: 'Open Result to see your marks.' },
  Failed: { title: 'You did not pass.', text: 'Open Result to see your marks.' },
  Completed: { title: 'Your internship is complete.', text: '' },
  Rejected: { title: 'This placement was not approved.', text: 'You can look for another one.' },
  Cancelled: { title: 'This internship was cancelled.', text: 'You can look for another one.' }
};

/** Between the supervisor and the start, the text follows the two forms. */
const formTexts: Record<string, { title: string; text: string }> = {
  'Documents submitted': { title: 'Documents submitted.', text: 'The Internship Office must approve both your agreement and your registration form before you start.' },
  'Changes asked': { title: 'Changes asked.', text: 'The Internship Office asked you to change a form. Upload it again under Documents.' },
  Approved: { title: 'Your placement is approved.', text: 'Your internship starts on its start date.' }
};
export const internshipText = ({ status, shownStatus }: Internship): { title: string; text: string } =>
  (status === 'Awaiting agreement' && formTexts[shownStatus]) || texts[status];
