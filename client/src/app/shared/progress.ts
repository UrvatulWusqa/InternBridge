import { Component, computed, input } from '@angular/core';
import { InternshipStatus } from '../core/models';
import { Steps } from './steps';

const stepOf: Record<InternshipStatus, number> = {
  'Pending approval': -1, 'Awaiting supervisor': 0, 'Awaiting agreement': 2, Active: 3, 'Documents due': 4,
  'Under evaluation': 5, Passed: 6, Failed: 6, Completed: 6, Rejected: -1, Cancelled: -1
};

/** The seven steps of an internship. */
@Component({
  selector: 'app-progress',
  imports: [Steps],
  template: `<app-steps label="Internship progress" [current]="current()"
    [steps]="['Approved', 'Supervisor assigned', 'Agreement', 'Active', 'Documents due', 'Evaluation', 'Result']" />`
})
export class Progress {
  readonly status = input<InternshipStatus>();
  protected readonly current = computed(() => (this.status() ? stepOf[this.status()!] : -1));
}
