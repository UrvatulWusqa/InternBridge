import { Component, Injectable, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { Observable, filter } from 'rxjs';
import { StatusBadge, Tone } from './status-badge';

export interface Question {
  title: string;
  text: string[];
  /** A list to check before confirming, such as the documents of a student. */
  items?: { label: string; status: string; tone: Tone }[];
  confirm: string;
  danger?: boolean;
  /** Label of a text box that must be filled in, such as a reason. */
  reason?: string;
}

@Component({
  imports: [MatDialogModule, StatusBadge],
  template: `
    <div class="dialog">
      <h2 mat-dialog-title>{{ question.title }}</h2>
      @for (line of question.text; track line) { <p>{{ line }}</p> }
      @if (question.items; as items) {
        <div class="checks items" tabindex="0" role="group" aria-label="Details">
          @for (item of items; track item.label) { <div>{{ item.label }} <app-status-badge [status]="item.status" [tone]="item.tone" /></div> }
        </div>
      }
      @if (question.reason) {
        <div class="stack" style="gap: 6px">
          <label for="dialog-reason"><strong>{{ question.reason }}</strong></label>
          <textarea id="dialog-reason" class="input" rows="3" maxlength="1000" #box (input)="reason.set(box.value.trim())"
            [attr.aria-invalid]="missing() ? true : null"></textarea>
          @if (missing()) { <div class="field-error" role="alert">Write a reason. The student will see it.</div> }
        </div>
      }
      <div class="row">
        <button class="btn" [class.btn-danger]="question.danger" type="button" (click)="confirm()">{{ question.confirm }}</button>
        <button class="link" type="button" mat-dialog-close>Cancel</button>
      </div>
    </div>
  `,
  styles: `.items { max-height: 40vh; overflow-y: auto; padding: 14px 16px; border: 1px solid var(--line); border-radius: 8px; }`
})
export class ConfirmDialog {
  protected readonly question = inject<Question>(MAT_DIALOG_DATA);
  private readonly dialog = inject(MatDialogRef);
  protected readonly reason = signal('');
  protected readonly missing = signal(false);

  protected confirm(): void {
    this.missing.set(!!this.question.reason && !this.reason());
    if (!this.missing()) this.dialog.close({ reason: this.reason() });
  }
}

/** Asks a question and continues only when the person confirms. */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private readonly dialogs = inject(MatDialog);

  ask(question: Question): Observable<{ reason: string }> {
    return this.dialogs.open(ConfirmDialog, { data: question, width: '560px' }).afterClosed().pipe(filter(Boolean));
  }
}
