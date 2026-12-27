import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { ApiError } from '../core/api.service';
import { FileService } from '../core/file.service';
import { FormKey, Internship } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { Field, InputDirective } from '../shared/field';
import { Panel } from '../shared/panel';
import { PdfPreview } from '../shared/pdf-preview';
import { formTitles } from '../shared/work';

/** One form that the student submitted, for the officer to read and decide. */
@Component({
  selector: 'app-form-review',
  imports: [DatePipe, Field, InputDirective, Panel, PdfPreview],
  template: `
    <app-panel [heading]="title()">
      <div class="stack">
        <p class="small">Submitted on {{ form().at | date: 'd MMMM y' }}. {{ hint() }}</p>
        <app-pdf-preview [file]="form().file" [name]="title()" />
        <div class="row"><button class="link" type="button" (click)="open()">Open PDF in a new tab</button></div>
        <app-field label="Feedback" hint="The student will see this. It is needed only when you ask for changes.">
          <textarea appInput rows="2" maxlength="1000" #box [value]="comment()" (input)="comment.set(box.value)"></textarea>
        </app-field>
        @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
        <div class="row">
          <button class="btn" type="button" [disabled]="saving()" [attr.aria-label]="'Approve ' + title()" (click)="decide('Approved')">Approve form</button>
          <button class="btn btn-outline" type="button" [disabled]="saving()" [attr.aria-label]="'Ask for changes: ' + title()" (click)="decide('Changes asked')">Ask for changes</button>
        </div>
      </div>
    </app-panel>
  `
})
export class FormReview {
  private readonly placements = inject(PlacementService);
  private readonly files = inject(FileService);
  readonly internship = input.required<Internship>();
  readonly type = input.required<FormKey>();
  readonly reviewed = output<Internship>();
  protected readonly form = computed(() => this.internship().forms![this.type()]!);
  protected readonly title = computed(() => formTitles[this.type()]);
  protected readonly hint = computed(() => {
    if (this.type() !== 'agreement') return 'Check the student details and the signatures.';
    return `Check the dates, the supervisors and the signatures.${this.internship().isSummer
      ? ' This is a summer internship, so the student must also state that they are not enrolled in other courses.' : ''}`;
  });
  protected readonly comment = signal('');
  protected readonly saving = signal(false);
  protected readonly error = signal('');

  protected open(): void {
    this.files.open(this.form().file, `${this.title()}.pdf`).subscribe({ error: (error: ApiError) => this.error.set(error.message) });
  }

  protected decide(decision: 'Approved' | 'Changes asked'): void {
    this.error.set(decision === 'Changes asked' && !this.comment().trim() ? 'Write what the student should change.' : '');
    if (this.error()) return;
    this.saving.set(true);
    this.placements.reviewForm(this.internship().id, this.type(), this.form().file, decision, this.comment().trim()).subscribe({
      next: (internship) => { this.saving.set(false); this.reviewed.emit(internship); },
      error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); }
    });
  }
}
