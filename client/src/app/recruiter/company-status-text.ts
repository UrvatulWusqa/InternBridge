import { CompanyStatus } from '../core/models';

/** What each status means for the recruiter. */
export const companyStatusText: Record<CompanyStatus, string> = {
  'Email unverified': 'Confirm your email to send the company for review.',
  'Pending review': 'The Internship Office is reviewing your company. You will get an email with the decision.',
  'More info needed': 'The Internship Office needs a correction. Update the company profile to send it back for review.',
  Approved: 'Your company is approved.',
  Rejected: 'Your company was not approved. This decision is final.',
  Suspended: 'Your company is suspended. You cannot make new offers, but current internships can finish.'
};
