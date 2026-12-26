import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { AsideNote, AsideNotes } from '../shared/aside-notes';
import { Field, InputDirective, PasswordField } from '../shared/field';
import { fixFieldsText, showServerErrors } from '../shared/form-errors';
import { PublicPage } from '../shared/public-page';

@Component({
  imports: [ReactiveFormsModule, RouterLink, AsideNotes, Field, InputDirective, PasswordField, PublicPage],
  template: `
    <app-public-page>
      <app-aside-notes aside heading="Welcome to InternBridge" [notes]="notes" />
      @if (state() === 'done') {
        <div class="stack" style="gap: 6px"><h1>Your account is ready</h1><div class="muted">Sign in with your email and the password you chose.</div></div>
        <a class="btn" routerLink="/login">Sign in</a>
      } @else if (state() === 'expired') {
        <div class="stack" style="gap: 6px">
          <h1>This link no longer works</h1>
          <div class="muted">It has expired or was already used. Ask the Internship Office to send a new invitation.</div>
        </div>
        <p class="muted">Account set up already? <a routerLink="/login"><b>Sign in</b></a></p>
      } @else {
        <div class="stack" style="gap: 6px"><h1>Set up your account</h1><div class="muted">You were invited as a faculty supervisor.</div></div>
        @if (error()) { <div class="notice bad" role="alert"><strong>Your account is not created yet.</strong> {{ error() }}</div> }
        <form class="stack" style="gap: 22px" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <app-field label="Designation" [messages]="{ required: 'Enter your designation, such as Assistant Professor.' }">
            <input appInput formControlName="designation" autocomplete="organization-title" />
          </app-field>
          <app-field label="Areas of expertise" hint="Used to suggest suitable interns. Separate each one with a comma."
            [messages]="{ required: 'Enter at least one area.', pattern: 'Enter at least one area.' }">
            <input appInput formControlName="expertise" autocomplete="off" />
          </app-field>
          <app-field label="Most interns at once" [messages]="{ required: 'Enter a number from 1 to 50.' }">
            <input appInput type="number" min="1" max="50" formControlName="maxInterns" />
          </app-field>
          <app-password-field label="Create a password" [isNew]="true" formControlName="password" />
          <button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Creating account…' : 'Create account' }}</button>
        </form>
      }
    </app-public-page>
  `,
  styles: `b { font-weight: 600; }`
})
export class AcceptInvite {
  private readonly auth = inject(AuthService);
  /** Filled from ?token= in the address. */
  readonly token = input<string>();
  protected readonly state = signal<'form' | 'done' | 'expired'>('form');
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly notes: AsideNote[] = [
    { title: 'Your role', text: 'You will review reports and give marks to the interns assigned to you.' },
    { title: 'Your account', text: 'The Internship Office created this invitation. It works once.' }
  ];
  protected readonly form = inject(NonNullableFormBuilder).group({
    designation: ['', Validators.required],
    expertise: ['', [Validators.required, Validators.pattern(/.*[^\s,].*/)]],
    maxInterns: [5, [Validators.required, Validators.min(1), Validators.max(50)]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });

  protected submit(): void {
    this.form.markAllAsTouched();
    this.error.set(fixFieldsText(this.form));
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    const values = this.form.getRawValue();
    const expertise = values.expertise.split(',').map((area) => area.trim()).filter(Boolean);
    this.auth.acceptInvite({ ...values, expertise, token: this.token() ?? '' }).subscribe({
      next: () => this.state.set('done'),
      error: (error: ApiError) => {
        this.saving.set(false);
        if (error.code === 'INVALID_TOKEN' || error.fields['token']) return this.state.set('expired');
        this.error.set(error.message);
        showServerErrors(this.form, error);
      }
    });
  }
}
