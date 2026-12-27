import { DatePipe } from '@angular/common';
import { Component, inject, input, signal } from '@angular/core';
import { ApiError } from '../core/api.service';
import { FileService } from '../core/file.service';
import { ReviewEntry } from '../core/models';
import { itemTitle } from './request-notice';

@Component({
  selector: 'app-review-history',
  imports: [DatePipe],
  template: `
    <ol>
      @for (entry of entries(); track entry.at) {
        <li>
          <strong>{{ entry.to }}</strong>
          <div class="small">{{ entry.at | date }}</div>
          @if (entry.items?.length) {
            <ul>
              @for (item of entry.items; track item.key) {
                <li>{{ title(item) }}
                  @if (item.answer) { <div class="answer">{{ item.answer }}</div> @if (item.old) { <div class="small">Before: {{ item.old }}</div> } }
                  @else if (item.file) {
                    <div class="row" style="gap: 0 16px"><button class="link" type="button" [attr.aria-label]="'Open ' + title(item)" (click)="open(item.file, title(item))">Open PDF</button>
                    @if (item.oldFile) { <button class="link" type="button" (click)="open(item.oldFile, 'Earlier document')">Earlier PDF</button> }</div>
                  } @else if (item.note) { <div class="small">{{ item.note }}</div> }
                </li>
              }
            </ul>
          }
          @if (entry.comment) { <p>{{ entry.comment }}</p> }
        </li>
      } @empty { <li class="muted">No decisions yet.</li> }
    </ol>
    @if (error()) { <div class="field-error" role="alert">{{ error() }}</div> }
  `,
  styles: `
    ol { list-style: none; padding: 0; display: grid; gap: 14px; }
    ul { margin: 6px 0; padding-left: 18px; display: grid; gap: 6px; overflow-wrap: anywhere; }
    .answer { font-weight: 600; }
    strong { font-weight: 600; }
    p { white-space: pre-line; overflow-wrap: anywhere; }
  `
})
export class ReviewHistory {
  private readonly files = inject(FileService);
  readonly entries = input.required<ReviewEntry[]>();
  protected readonly title = itemTitle;
  protected readonly error = signal('');

  protected open(file: string, name: string): void {
    this.error.set('');
    this.files.open(file, `${name}.pdf`).subscribe({ error: (error: ApiError) => this.error.set(error.message) });
  }
}
