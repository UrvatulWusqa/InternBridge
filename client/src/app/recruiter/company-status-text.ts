import { CompanyStatus } from '../core/models';

interface StatusText { title: string; text: string; tone: 'good' | 'warn' | 'bad' | 'info'; action: string }

/** What each status means for the recruiter. */
export const companyStatusText: Record<CompanyStatus, StatusText> = {
  'Email unverified': { title: 'Confirm your email.', text: 'The review starts after that.', tone: 'warn', action: 'View profile' },
  'Pending review': { title: 'Your company is being reviewed.', text: 'You will get an email with the decision.', tone: 'info', action: 'View profile' },
  'More info needed': { title: 'More information needed.', text: 'Answer the request of the Internship Office.', tone: 'warn', action: 'Answer the request' },
  Approved: { title: 'Your company is approved.', text: 'The Internship Office has checked your details.', tone: 'good', action: 'View profile' },
  Rejected: { title: 'Your company was not approved.', text: 'This decision is final.', tone: 'bad', action: 'View profile' },
  Suspended: { title: 'Your company is suspended.', text: 'You cannot make new offers, but current internships can finish.', tone: 'bad', action: 'View profile' }
};
