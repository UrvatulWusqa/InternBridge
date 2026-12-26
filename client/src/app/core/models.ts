export type Role = 'student' | 'recruiter' | 'faculty' | 'officer';

export type CompanyStatus =
  | 'Email unverified' | 'Pending review' | 'More info needed' | 'Approved' | 'Rejected' | 'Suspended';

export interface CurrentUser {
  id: string;
  email: string;
  role: Role;
  name: string;
  registrationNo?: string;
  company?: { id: string; name: string; status: CompanyStatus };
}

export interface ReviewEntry { from: string; to: string; comment?: string; at: string }

export interface Company {
  _id: string;
  name: string;
  registrationType: 'SECP' | 'NTN';
  registrationNo: string;
  website?: string;
  documentFile?: string;
  status: CompanyStatus;
  reviewHistory: ReviewEntry[];
  createdAt: string;
  contact?: { name: string; designation: string; phone: string; email: string; freeEmail: boolean };
  emailSent?: boolean;
}

export interface EligibleStudent {
  id: string;
  registrationNo: string;
  name: string;
  email: string;
  program: string;
  completedSemesters: number;
  cgpa: number;
  hasAccount: boolean;
}

export interface StudentPage { total: number; page: number; pageSize: number; students: EligibleStudent[] }

export interface ImportMessage { line: number; registrationNo: string; message: string }
export interface ImportResult {
  added: number; updated: number; skipped: number; problems: ImportMessage[]; warnings: ImportMessage[];
}

export interface Invitation { name: string; email: string; designation?: string; status: 'Invited' | 'Accepted'; invitedAt: string }

export interface SentEmail { email: string; emailSent: boolean }
