import { Component, OnInit, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { AsideNote, AsideNotes } from '../shared/aside-notes';
import { PasswordField } from '../shared/field';
import { showServerErrors } from '../shared/form-errors';
import { PublicPage } from '../shared/public-page';

@Component({
  imports: [ReactiveFormsModule, RouterLink, MatProgressBarModule, AsideNotes, PasswordField, PublicPage],
  template: `
    <app-public-page>
      <app-aside-notes aside heading="Almost done" [notes]="notes" />
      @if (state() === 'done') {
        <div class="stack" style="gap: 6px"><h1>Your password was changed</h1><div class="muted">Sign in with your new password.</div></div>
        <a class="btn" routerLink="/login">Sign in</a>
      } @else if (state() === 'expired') {
        <div class="stack" style="gap: 6px"><h1>This link no longer works</h1><div class="muted">It has expired or was already used.</div></div>
        <a class="btn" routerLink="/forgot-password">Send a new link</a>
      } @else if (state() === 'form') {
        <h1>Choose a new password</h1>
        @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
        <form class="stack" style="gap: 22px" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <app-password-field label="New password" [isNew]="true" formControlName="password" />
          <button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save new password' }}</button>
        </form>
      } @else { <h1>Checking your link</h1><mat-progress-bar mode="indeterminate" aria-label="Checking" /> }
    </app-public-page>
  `
})
export class ResetPassword implements OnInit {
  private readonly auth = inject(AuthService);
  /** Filled from ?token= in the address. */
  readonly token = input<string>();
  protected readonly notes: AsideNote[] = [{ title: 'After this', text: 'You will sign in again with your new password.' }];
  protected readonly state = signal<'checking' | 'form' | 'done' | 'expired'>('checking');
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({ password: ['', [Validators.required, Validators.minLength(8)]] });

  ngOnInit(): void {
    this.auth.checkLink(this.token() ?? '', 'reset-password').subscribe(({ status }) => this.state.set(status === 'open' ? 'form' : 'expired'));
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.auth.resetPassword(this.token() ?? '', this.form.getRawValue().password).subscribe({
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
