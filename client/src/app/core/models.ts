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

export type RequestKey = 'document' | 'additionalDocument' | 'registrationNo' | 'name' | 'website' | 'contact' | 'other';
/** One thing that the officer asked for. In the company's reply it also has the answer, and what it replaced. */
export interface RequestItem {
  key: RequestKey; label: string; detail?: string; note?: string; answer?: string; old?: string; file?: string; oldFile?: string;
}
export interface ReviewEntry { from: string; to: string; comment?: string; at: string; items?: RequestItem[]; checks?: { label: string; done: boolean }[] }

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

export interface Invitation { name: string; email: string; role: 'Faculty' | 'Company'; companyName?: string; designation?: string; status: 'Invited' | 'Accepted'; invitedAt: string }

export interface SentEmail { email: string; emailSent: boolean }

export const MODES = ['On-site', 'Virtual', 'Hybrid'] as const;
export const CATEGORIES = [
  'Software testing', 'Web development', 'Mobile development', 'Data science and AI', 'Cyber security', 'DevOps and cloud', 'Databases'
] as const;
export type Mode = (typeof MODES)[number];

export type ApplicationStatus =
  | 'Applied' | 'Shortlisted' | 'Interview' | 'Offered' | 'Accepted' | 'Rejected' | 'Declined' | 'Withdrawn';
export type InternshipStatus =
  | 'Pending approval' | 'Awaiting supervisor' | 'Awaiting agreement' | 'Active' | 'Documents due' | 'Under evaluation'
  | 'Passed' | 'Failed' | 'Completed' | 'Rejected' | 'Cancelled';

export interface Review { decision: 'Approved' | 'Changes asked'; comment?: string; at: string }
/** One log or document of the schedule, with what was submitted for it. */
export interface WorkItem {
  id?: string; opens: string; due: string; status: 'Not submitted' | 'Draft' | 'Submitted' | 'Changes asked' | 'Reviewed';
  submittedAt?: string; late: boolean; overdue: boolean; editable?: boolean;
}
export type DocumentType = 'proposal' | 'progress' | 'summary' | 'finalReport';
export interface WorkDocument extends WorkItem {
  type: DocumentType; number: number; title: string; content?: Record<string, string>; file?: string; review?: Review;
}
export interface WeeklyLog extends WorkItem {
  week: number; start: string; end: string; file?: string; facultyReview?: Review;
}
/** The signed forms that the student uploads before the start. */
export type FormKey = 'agreement' | 'registration';
export interface StartForm { file: string; at: string; review?: Review }
/** A blank Word form. Without a file, the office has not added it yet. */
export interface Template { key: string; title: string; file?: string; name?: string; updatedAt?: string }
export interface Evaluation {
  submitted: boolean; open: boolean; max: number; due?: string; overdue?: boolean; scores?: Record<string, number>; total?: number; comments?: string;
}
export type EvaluationType = 'company' | 'faculty' | 'office';

export interface RecruiterDetails { name: string; designation: string; phone: string }
export interface StudentDetails {
  id: string; name: string; email: string; registrationNo: string; program: string; completedSemesters: number; cgpa?: number;
  contact?: string; preferredField?: string; skills: string[]; cvFile?: string; cvName?: string;
}

export interface Vacancy {
  _id: string; title: string; category?: string; description?: string; requiredSkills: string[]; mode?: Mode;
  seats: number; filledSeats: number; deadline?: string; status: 'Draft' | 'Open' | 'Closed'; shownStatus: string;
  companyName?: string; companyWebsite?: string; applied?: boolean; canApply?: boolean; applicants?: number; match?: Match | null;
}

export interface SiteSupervisor { name: string; designation?: string; email?: string }
export interface Offer { startDate: string; endDate: string; mode: Mode; hoursPerWeek: number; siteSupervisor: SiteSupervisor }

export interface Application {
  id: string; status: ApplicationStatus; offer?: Offer; appliedAt: string; companyName: string;
  vacancy: { id: string; title: string; mode: Mode; seats: number; filledSeats: number };
  student?: StudentDetails; match?: Match | null;
}

export interface Supervisor { match?: boolean; id: string; name: string; designation?: string; expertise: string[]; maxInterns: number; interns: number }

export interface Internship extends Offer {
  /** `shownStatus` also says how far the forms from before the start are, such as "Documents submitted". */
  id: string; status: InternshipStatus; shownStatus: string; source: 'Platform' | 'Self-arranged'; role: string; description?: string; companyName: string;
  days: number; student: StudentDetails; facultySupervisor?: { id: string; name: string; designation?: string; email: string };
  forms?: Partial<Record<FormKey, StartForm>>;
  documents: WorkDocument[]; logs: WeeklyLog[]; evaluations: Partial<Record<EvaluationType, Evaluation>>;
  result?: Record<EvaluationType | 'total', number>; remindedOn?: string;
  isSummer: boolean; statusHistory: ReviewEntry[]; createdAt: string;
  host?: {
    companyName: string; website?: string; registrationType?: 'SECP' | 'NTN'; registrationNo?: string;
    contactName: string; contactEmail: string; freeEmail: boolean;
  };
  checks?: { semesters: boolean; cgpa: boolean; length: boolean; company: boolean | null };
  emailSent?: boolean;
}

/** What the API says about an email link before it is used. */
export interface LinkState { status: 'open' | 'expired' | 'done' | 'unknown'; email?: string }
export interface Match { score: number; missing: string[] }
/** Date and times are in Pakistan time, such as "2026-12-29" and "10:30". */
export interface Interview {
  id: string; application: string; status: 'Scheduled' | 'Cancelled'; mode: 'Video call' | 'In person'; locationOrLink: string;
  date: string; start: string; end: string; companyName: string; vacancyTitle: string; student?: { name: string; email: string };
}
/** `outdated` marks an interview time that no longer holds, or an intern who has another supervisor now. */
export interface NotificationItem { id: string; message: string; link: string; read: boolean; createdAt: string; outdated?: 'Changed' | 'Cancelled' }
export interface Notifications { unread: number; items: NotificationItem[] }
export interface Counted { label: string; count: number }
export interface Statistics { terms: string[]; term: string; total: number; byStatus: Counted[]; byCompany: Counted[]; byMode: Counted[] }
