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
          <strong>{{ entry.to }}</strong>
          <div class="small">{{ entry.at | date }}</div>
          @if (entry.comment) { <p>{{ entry.comment }}</p> }
        </li>
      } @empty { <li class="muted">No decisions yet.</li> }
    </ol>
  `,
  styles: `
    ol { list-style: none; padding: 0; display: grid; gap: 14px; }
    strong { font-weight: 600; }
    p { white-space: pre-line; overflow-wrap: anywhere; }
  `
})
export class ReviewHistory {
  readonly entries = input.required<ReviewEntry[]>();
}
