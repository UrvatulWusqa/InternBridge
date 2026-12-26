import { Component, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';

export type RejectChoice = 'reject' | 'more-info' | undefined;

@Component({
  imports: [MatDialogModule],
  template: `
    <div class="body">
      <h2 mat-dialog-title>Reject {{ data.name }} permanently?</h2>
      <p>A rejected company can never be approved, and it cannot register again with this number.</p>
      <p>For a mistake they can fix, such as a wrong number or an unclear document, ask for more information instead.</p>
      <label class="choice"><input type="checkbox" [checked]="confirmed()" (change)="confirmed.set(!confirmed())" />I understand that this cannot be undone</label>
      <div class="row">
        <button class="btn" type="button" [mat-dialog-close]="'more-info'" cdkFocusInitial>Ask for more information</button>
        <button class="btn btn-danger" type="button" [mat-dialog-close]="'reject'" [disabled]="!confirmed()">Reject permanently</button>
        <button class="link" type="button" mat-dialog-close>Cancel</button>
      </div>
    </div>
  `,
  styles: `
    .body { padding: 24px; display: flex; flex-direction: column; gap: 16px; color: var(--text); font-size: 16px; line-height: 1.5; letter-spacing: normal; }
    h2 { padding: 0; }
    h2::before { display: none; }
  `
})
export class RejectDialog {
  protected readonly data = inject<{ name: string }>(MAT_DIALOG_DATA);
  protected readonly confirmed = signal(false);
}
