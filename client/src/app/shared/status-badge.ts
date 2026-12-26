import { Component, computed, input } from '@angular/core';

const tones: Record<string, string> = {
  Approved: 'good', Accepted: 'good', Rejected: 'bad', Suspended: 'bad',
  'More info needed': 'warn', 'Pending review': 'info', Invited: 'info'
};

@Component({
  selector: 'app-status-badge',
  template: `<span [class]="tone()">{{ status() }}</span>`,
  styles: `
    span { display: inline-block; padding: 2px 10px; border-radius: 6px; font-size: 13px; font-weight: 500;
      white-space: nowrap; background: #e9edf3; color: var(--muted); }
    .good { background: var(--good-bg); color: var(--good); }
    .warn { background: var(--warn-bg); color: var(--warn); }
    .bad { background: var(--bad-bg); color: var(--bad); }
    .info { background: var(--info-bg); color: var(--info); }
  `
})
export class StatusBadge {
  readonly status = input.required<string>();
  protected readonly tone = computed(() => tones[this.status()] ?? '');
}
