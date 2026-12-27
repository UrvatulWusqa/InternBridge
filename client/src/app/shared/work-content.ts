import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { ApiError } from '../core/api.service';
import { FileService } from '../core/file.service';
import { Review, WeeklyLog, WorkDocument } from '../core/models';
import { DayPipe } from './day';
import { PdfPreview } from './pdf-preview';
import { isLog, textLabels, titleOf } from './work';

/** Shows what the student wrote in a log or document, and what the supervisors answered. */
@Component({
  selector: 'app-work-content',
  imports: [DatePipe, DayPipe, PdfPreview],
  template: `
    <div class="stack">
      @if (item().submittedAt) {
        <p class="small">Submitted on {{ item().submittedAt | date: 'd MMMM y' }}, {{ item().late ? 'late' : 'on time' }}{{ countsText() }}</p>
      }
      @if (log(); as l) {
        <dl class="facts"><div><dt>Dates</dt><dd>{{ l.start | day: 'd MMMM' }} to {{ l.end | day: 'd MMMM y' }}</dd></div>@if (l.hours !== undefined && !l.file) { <div><dt>Hours</dt><dd>{{ l.hours }}</dd></div> }</dl>
        @if (!l.file) { <p class="text">{{ l.tasks }}</p> }
      }
      @for (part of parts(); track part.label) { <div><strong>{{ part.label }}</strong><p class="text">{{ part.text }}</p></div> }
      @if (item().file; as file) {
        <app-pdf-preview [file]="file" [name]="title()" />
        <div class="row"><button class="link" type="button" (click)="open(file)">Open PDF in a new tab</button></div>
      }
      @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
      @for (r of reviews(); track r.who) {
        <div class="notice" [class.good]="r.review.decision === 'Approved'" [class.warn]="r.review.decision !== 'Approved'">
          <strong>{{ r.who }}: {{ r.review.decision === 'Approved' ? 'approved' : 'asked for changes' }}</strong>
          @if (r.review.comment) { <div class="text">{{ r.review.comment }}</div> }
        </div>
      }
    </div>
  `
})
export class WorkContent {
  private readonly files = inject(FileService);
  readonly item = input.required<WeeklyLog | WorkDocument>();
  protected readonly title = computed(() => titleOf(this.item()));
  protected readonly error = signal('');
  protected readonly log = computed(() => { const item = this.item(); return isLog(item) ? item : null; });
  protected readonly document = computed(() => { const item = this.item(); return isLog(item) ? null : item; });
  protected readonly parts = computed(() => {
    const document = this.document();
    if (!document?.content || document.file || document.type === 'finalReport') return []; // A file replaces older text.
    return textLabels[document.type]
      .map(({ key, label }) => ({ label, text: [document.content![key] ?? ''].flat().join(', ') }))
      .filter((part) => part.text);
  });
  protected readonly reviews = computed(() => {
    const log = this.log();
    const all: { who: string; review?: Review }[] = log
      ? [{ who: 'Site supervisor', review: log.siteReview }, { who: 'Faculty supervisor', review: log.facultyReview }]
      : [{ who: this.document()!.type === 'proposal' ? 'Site supervisor' : 'Faculty supervisor', review: this.document()!.review }];
    return all.filter((r): r is { who: string; review: Review } => !!r.review);
  });

  protected countsText(): string {
    const { late, counts } = this.item();
    return !late || counts === undefined ? '' : counts ? '. The office decided that it counts.' : '. The office decided that it does not count.';
  }

  protected open(file: string): void {
    this.files.open(file, `${titleOf(this.item())}.pdf`).subscribe({ error: (error: ApiError) => this.error.set(error.message) });
  }
}
