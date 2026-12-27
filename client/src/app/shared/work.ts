import { formatDate } from '@angular/common';
import { FormKey, Internship, Role, StartForm, WeeklyLog, WorkDocument, WorkItem } from '../core/models';
import { today } from './day';
import { Tone } from './status-badge';

/** The parts of a progress report, which is the only document that is written online. */
export const progressFields = [
  { key: 'workDone', label: 'Work done' }, { key: 'problems', label: 'Problems faced' }, { key: 'plan', label: 'Plan for the next period' }
];
export const formTitles: Record<FormKey, string> = { agreement: 'Internship agreement', registration: 'Course registration form' };
export const disapproved = (form?: StartForm): boolean => !!form?.review && form.review.decision !== 'Approved';
/** The submitted forms that the officer has not checked yet. */
export const formsToCheck = (internship: Internship): FormKey[] => internship.status !== 'Awaiting agreement' ? []
  : (Object.keys(formTitles) as FormKey[]).filter((key) => internship.forms?.[key] && !internship.forms[key]!.review);
/** What the student still has to upload, or upload again. */
export const formsToUpload = (internship: Internship): FormKey[] => internship.status !== 'Awaiting agreement' ? []
  : (Object.keys(formTitles) as FormKey[]).filter((key) => !internship.forms?.[key] || disapproved(internship.forms[key]));

const short = (value: string) => formatDate(value.length === 10 ? `${value}T00:00:00+05:00` : value, 'd MMM', 'en-US', '+0500');
export const isLog = (item: WorkItem): item is WeeklyLog => 'week' in item;
export const kindOf = (item: WorkItem): 'logs' | 'documents' => (isLog(item) ? 'logs' : 'documents');
export const titleOf = (item: WeeklyLog | WorkDocument): string => (isLog(item) ? `Week ${item.week} log` : item.title);
export const submitted = (item: WorkItem): boolean => !!item.submittedAt;
export const logsDone = (internship: Internship): number => internship.logs.filter(submitted).length;

export function formBadge(form?: StartForm): { text: string; tone: Tone } {
  if (!form) return { text: 'Not submitted', tone: 'neutral' };
  if (form.review) return disapproved(form) ? { text: 'Disapproved', tone: 'bad' } : { text: 'Approved', tone: 'good' };
  return { text: `Submitted ${short(form.at)}`, tone: 'info' };
}

/** Words and colour for a document, such as "Submitted 2 Dec, late". */
export function workBadge(item: WorkItem): { text: string; tone: Tone } {
  const late = item.late ? ', late' : '';
  switch (item.status) {
    case 'Reviewed': return { text: `Reviewed${late}`, tone: 'good' };
    case 'Changes asked': return { text: 'Changes asked', tone: 'warn' };
    case 'Submitted': return { text: `Submitted ${short(item.submittedAt!)}${late}`, tone: item.late ? 'warn' : 'info' };
    default: return item.overdue
      ? { text: `${item.status}, due ${short(item.due)}`, tone: 'bad' }
      : { text: item.status === 'Draft' ? `Draft, due ${short(item.due)}` : `Due ${short(item.due)}`, tone: item.status === 'Draft' ? 'warn' : 'neutral' };
  }
}

/** For example "7 of 9, 1 late". */
export function submittedText({ logs, documents }: Internship): string {
  const items = [...documents, ...logs];
  const late = items.filter((item) => item.late).length;
  return `${items.filter(submitted).length} of ${items.length}${late ? `, ${late} late` : ''}`;
}

/** Whether a log or document came in on time, late or not at all. */
export function checkBadge(item: WorkItem): { text: string; tone: Tone } {
  if (!submitted(item)) return { text: 'Missing', tone: 'bad' };
  if (!item.late) return { text: 'On time', tone: 'good' };
  return { text: item.counts === undefined ? 'Late' : item.counts ? 'Late, counts' : 'Late, does not count', tone: 'warn' };
}

/** Logs and documents exist from the start of an internship. They stay readable after it was cancelled. */
export function hasWork(internship: Internship): boolean {
  if (['Active', 'Documents due', 'Under evaluation', 'Passed', 'Failed', 'Completed'].includes(internship.status)) return true;
  return internship.status === 'Cancelled' && [...internship.logs, ...internship.documents].some(submitted);
}

/** Colour for a match score. */
export const matchTone = (score: number): Tone => (score >= 75 ? 'good' : score >= 40 ? 'warn' : 'neutral');

/** What one supervisor said about a log. */
export function reviewBadge(log: WeeklyLog, by: 'siteReview' | 'facultyReview'): { text: string; tone: Tone } | null {
  if (log[by]) return { text: log[by]!.decision, tone: log[by]!.decision === 'Approved' ? 'good' : 'warn' };
  if (log.status === 'Submitted') return { text: 'Waiting', tone: 'info' };
  if (log.overdue) return { text: 'Missing', tone: 'bad' };
  return log.opens <= today() ? { text: `Due ${short(log.due)}`, tone: 'neutral' } : null;
}

export interface Waiting { id: string; title: string; internship: Internship; submittedAt: string }

/** Logs and documents that wait for a supervisor, oldest first. */
export function waitingFor(role: Role, internships: Internship[]): Waiting[] {
  const review = role === 'faculty' ? 'facultyReview' : 'siteReview';
  const type = role === 'faculty' ? 'progress' : 'proposal';
  return internships.filter((i) => ['Active', 'Documents due', 'Under evaluation'].includes(i.status)).flatMap((internship) => [
    ...internship.logs.filter((l) => l.status === 'Submitted' && !l[review]),
    ...internship.documents.filter((d) => d.type === type && d.status === 'Submitted')
  ].map((item) => ({ id: item.id!, title: titleOf(item), internship, submittedAt: item.submittedAt! })))
    .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
}
