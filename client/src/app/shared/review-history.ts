import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { ReviewEntry } from '../core/models';

@Component({
  selector: 'app-review-history',
  imports: [DatePipe],
  template: `
    <ol>
      @for (entry of entries(); track entry.at) {
        <li>
          <strong>{{ entry.to }}</strong> <span class="muted">{{ entry.at | date }}</span>
          @if (entry.comment) { <p class="wrap">{{ entry.comment }}</p> }
        </li>
      } @empty { <li class="muted">No decisions yet.</li> }
    </ol>
  `,
  styles: `
    ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
    strong { font-weight: 500; margin-right: 8px; }
    p { margin: 2px 0 0; white-space: pre-line; }
  `
})
export class ReviewHistory {
  readonly entries = input.required<ReviewEntry[]>();
}
