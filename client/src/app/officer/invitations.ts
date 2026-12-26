import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { FormGroupDirective, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ApiError } from '../core/api.service';
import { Invitation } from '../core/models';
import { OfficerService } from '../core/officer.service';
import { errorText, showServerErrors } from '../shared/form-errors';
import { ListState } from '../shared/list-state';
import { StatusBadge } from '../shared/status-badge';

@Component({
  imports: [DatePipe, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, ListState, StatusBadge],
  template: `
    <h1>Faculty invitations</h1>
    <p class="page-intro">Each supervisor gets a link to set a password. Inviting someone again before they accept sends a new link.</p>
    <section class="panel">
      <h2>Invite a supervisor</h2>
      @if (message()) { <div class="notice" [class.good]="sent()" [class.warn]="!sent()" role="status">{{ message() }}</div> }
      @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
      <form class="form" [formGroup]="form" (ngSubmit)="submit()">
        <div class="form-row">
          <mat-form-field>
            <mat-label>Name</mat-label>
            <input matInput formControlName="name" autocomplete="off" />
            <mat-error>{{ errorText(form.controls.name) }}</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Email</mat-label>
            <input matInput type="email" formControlName="email" autocomplete="off" />
            <mat-error>{{ errorText(form.controls.email) }}</mat-error>
          </mat-form-field>
        </div>
        <div class="actions"><button mat-flat-button type="submit" [disabled]="saving()">{{ saving() ? 'Sending…' : 'Send invitation' }}</button></div>
      </form>
    </section>
    <section class="panel">
      <h2>Supervisors</h2>
      <app-list-state [loading]="loading()" [error]="loadError()" [empty]="!invitations().length" emptyText="Nobody has been invited yet." (retry)="load()" />
      @if (invitations().length) {
        <div class="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Designation</th><th>Invited</th><th>Status</th></tr></thead>
            <tbody>
              @for (i of invitations(); track i.email) {
                <tr><td>{{ i.name }}</td><td>{{ i.email }}</td><td>{{ i.designation }}</td><td>{{ i.invitedAt | date: 'd MMM y' }}</td>
                  <td><app-status-badge [status]="i.status" /></td></tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `
})
export class Invitations implements OnInit {
  private readonly officer = inject(OfficerService);
  private readonly formDirective = viewChild.required(FormGroupDirective);
  protected readonly errorText = errorText;
  protected readonly invitations = signal<Invitation[]>([]);
  protected readonly loading = signal(false);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly sent = signal(false);
  protected readonly message = signal('');
  protected readonly error = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]]
  });

  ngOnInit(): void { this.load(); }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.officer.invitations().subscribe({
      next: (list) => { this.loading.set(false); this.invitations.set(list); },
      error: (error: ApiError) => { this.loading.set(false); this.loadError.set(error.message); }
    });
  }

  protected submit(): void {
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.message.set('');
    this.error.set('');
    this.officer.invite(this.form.getRawValue()).subscribe({
      next: ({ email, emailSent }) => {
        this.saving.set(false);
        this.sent.set(emailSent);
        this.message.set(emailSent ? `Invitation sent to ${email}.` : `The email to ${email} could not be sent. Invite them again to retry.`);
        this.formDirective().resetForm(); // Also clears the "submitted" state, so the empty fields show no errors.
        this.load();
      },
      error: (error: ApiError) => {
        this.saving.set(false);
        this.error.set(error.message);
        showServerErrors(this.form, error);
      }
    });
  }
}
