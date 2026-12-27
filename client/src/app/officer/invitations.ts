import { Component, OnInit, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiError } from '../core/api.service';
import { Invitation } from '../core/models';
import { OfficerService } from '../core/officer.service';
import { Field, InputDirective } from '../shared/field';
import { fullEmail, showServerErrors } from '../shared/form-errors';
import { ListState } from '../shared/list-state';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { StatusBadge } from '../shared/status-badge';

@Component({
  imports: [ReactiveFormsModule, Field, InputDirective, ListState, PageHeader, Panel, StatusBadge],
  template: `
    <app-page-header heading="Invitations" intro="Invite faculty supervisors by email. Contacts of self-arranged companies are invited when you approve the placement." />
    @if (message()) { <div class="notice" [class.good]="sent()" [class.warn]="!sent()" role="status">{{ message() }}</div> }
    @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
    <div class="with-side" style="--side: 320px">
      <app-panel heading="Pending and accepted" [flush]="true">
        <app-list-state [loading]="loading()" [error]="loadError()" [empty]="!invitations().length" emptyText="Nobody has been invited yet." (retry)="load()" />
        @if (invitations().length) {
          <table class="table">
            <thead><tr><th style="width: 38%">Person</th><th style="width: 24%">Role</th><th style="width: 20%">Status</th><th></th></tr></thead>
            <tbody>
              @for (i of invitations(); track i.email) {
                <tr>
                  <th scope="row"><div>{{ i.name }}</div><div class="sub">{{ i.email }}</div></th>
                  <td data-label="Role"><div>{{ i.role }}</div>@if (i.companyName) { <div class="sub">{{ i.companyName }}</div> }</td>
                  <td data-label="Status"><app-status-badge [status]="i.status === 'Invited' ? 'Waiting' : i.status" /></td>
                  <td>
                    @if (i.status === 'Invited') {
                      <button class="link" type="button" [disabled]="saving()" [attr.aria-label]="'Resend invitation to ' + i.name" (click)="invite(i)">Resend</button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        }
      </app-panel>
      <app-panel heading="Invite someone">
        <form class="stack" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <app-field label="Full name" [messages]="{ required: 'Enter the person\\'s name.' }"><input appInput formControlName="name" autocomplete="off" /></app-field>
          <app-field label="Email" [messages]="{ required: 'Enter the person\\'s email.' }"><input appInput type="email" formControlName="email" autocomplete="off" /></app-field>
          <div class="row"><button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Sending…' : 'Send invitation' }}</button></div>
        </form>
      </app-panel>
    </div>
  `
})
export class Invitations implements OnInit {
  private readonly officer = inject(OfficerService);
  protected readonly invitations = signal<Invitation[]>([]);
  protected readonly loading = signal(false);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly sent = signal(false);
  protected readonly message = signal('');
  protected readonly error = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', Validators.required],
    email: ['', [Validators.required, fullEmail]]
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
    this.form.markAllAsTouched();
    if (this.form.valid) this.invite(this.form.getRawValue(), true);
  }

  /** Inviting the same person again sends a new link, so Resend uses the same request. */
  protected invite({ name, email }: { name: string; email: string }, fromForm = false): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.message.set('');
    this.error.set('');
    this.officer.invite({ name, email }).subscribe({
      next: ({ emailSent }) => {
        this.saving.set(false);
        this.sent.set(emailSent);
        this.message.set(emailSent ? `Invitation sent to ${email}.` : `The email to ${email} could not be sent. Use Resend to try again.`);
        if (fromForm) this.form.reset();
        this.load();
      },
      error: (error: ApiError) => {
        this.saving.set(false);
        this.error.set(error.message);
        if (fromForm) showServerErrors(this.form, error);
      }
    });
  }
}
