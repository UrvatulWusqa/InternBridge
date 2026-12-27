import { Component, computed, input } from '@angular/core';

export type Tone = 'good' | 'warn' | 'bad' | 'info' | 'neutral';

const tones: Record<string, Tone> = {
  Approved: 'good', Accepted: 'good', Open: 'good', Active: 'good', Passed: 'good', Completed: 'good', Submitted: 'info', 'Documents submitted': 'info', Reviewed: 'good', 'Changes asked': 'warn', Missing: 'bad', Received: 'good', 'Signed up': 'good', Confirmed: 'good',
  'Pending review': 'warn', 'More info needed': 'warn', 'Not eligible yet': 'warn', Draft: 'warn', 'To do': 'warn',
  'Pending approval': 'warn', 'Awaiting supervisor': 'warn', 'Awaiting agreement': 'warn', 'Documents due': 'warn', 'Self-arranged': 'warn',
  Rejected: 'bad', Suspended: 'bad', Failed: 'bad', Cancelled: 'bad',
  Waiting: 'info', Offered: 'info', Shortlisted: 'info', Interview: 'info', Platform: 'info', 'Under evaluation': 'info'
};

/** A status in words, with a colour that supports it. */
@Component({
  selector: 'app-status-badge',
  template: `<span [class]="shownTone()">{{ status() }}</span>`,
  styles: `
    :host { display: inline-flex; }
    span { padding: 3px 10px; border-radius: 6px; font-size: 14px; font-weight: 600; white-space: nowrap; }
    :host-context(td) span { white-space: normal; } /* A long status must fit a narrow column. */
    .good { background: var(--good-bg); color: var(--good); }
    .warn { background: var(--warn-bg); color: var(--warn); }
    .bad { background: var(--bad-bg); color: var(--bad); }
    .info { background: var(--info-bg); color: var(--info); }
    .neutral { background: var(--neutral-bg); color: var(--neutral); }
  `
})
export class StatusBadge {
  readonly status = input.required<string>();
  /** Only for text that is not a known status, such as "12 updated". */
  readonly tone = input<Tone>();
  protected readonly shownTone = computed(() => this.tone() ?? tones[this.status()] ?? 'neutral');
}
