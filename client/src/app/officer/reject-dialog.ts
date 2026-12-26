import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';

export type RejectChoice = 'reject' | 'more-info' | undefined;

@Component({
  imports: [MatButtonModule, MatCheckboxModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>Reject {{ data.name }} permanently?</h2>
    <mat-dialog-content>
      <p>A rejected company can never be approved, and it cannot sign up again with this registration number.</p>
      <p>For a mistake that the company can fix, such as a wrong number or an unclear document, choose "More info needed" instead.</p>
      <mat-checkbox [checked]="confirmed()" (change)="confirmed.set($event.checked)">I understand that this cannot be undone</mat-checkbox>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-button [mat-dialog-close]="'reject'" [disabled]="!confirmed()">Reject permanently</button>
      <button mat-flat-button [mat-dialog-close]="'more-info'" cdkFocusInitial>Ask for more info</button>
    </mat-dialog-actions>
  `
})
export class RejectDialog {
  protected readonly data = inject<{ name: string }>(MAT_DIALOG_DATA);
  protected readonly confirmed = signal(false);
}
