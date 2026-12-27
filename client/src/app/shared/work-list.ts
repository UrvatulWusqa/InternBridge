import { Component, computed, input, output } from '@angular/core';
import { Internship, WeeklyLog, WorkDocument } from '../core/models';
import { StatusBadge } from './status-badge';
import { checkBadge, submitted, titleOf } from './work';

/** Every document and log with whether it came on time, for the people who give marks. */
@Component({
  selector: 'app-work-list',
  imports: [StatusBadge],
  template: `
    <div class="checks">
      @for (item of items(); track titleOf(item)) {
        <div>
          @if (submitted(item)) { <button class="link" type="button" [attr.aria-current]="titleOf(item) === current() || null" (click)="opened.emit(item)">{{ titleOf(item) }}</button> }
          @else { {{ titleOf(item) }} }
          <app-status-badge [status]="checkBadge(item).text" [tone]="checkBadge(item).tone" />
        </div>
      }
    </div>
  `,
  styles: `[aria-current] { font-weight: 700; text-decoration: none; }`
})
export class WorkList {
  readonly internship = input.required<Internship>();
  /** The title of the item that is open now. */
  readonly current = input('');
  readonly opened = output<WeeklyLog | WorkDocument>();
  protected readonly items = computed(() => [...this.internship().documents, ...this.internship().logs]);
  protected readonly submitted = submitted;
  protected readonly checkBadge = checkBadge;
  protected readonly titleOf = titleOf;
}
