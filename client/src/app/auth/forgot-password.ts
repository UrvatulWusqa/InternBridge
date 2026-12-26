import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { AsideNote, AsideNotes } from '../shared/aside-notes';
import { Field, InputDirective } from '../shared/field';
import { fullEmail } from '../shared/form-errors';
import { PublicPage } from '../shared/public-page';

@Component({
  imports: [ReactiveFormsModule, RouterLink, AsideNotes, Field, InputDirective, PublicPage],
  template: `
    <app-public-page>
      <app-aside-notes aside heading="Reset your password" [notes]="notes" />
      <div class="stack" style="gap: 6px"><h1>Forgot your password?</h1><div class="muted">Enter your email. If an account uses it, we will send a reset link.</div></div>
      @if (sent()) { <div class="notice good" role="status">If an account uses this email, a reset link is on its way. Look in your spam and Promotions folders too.</div> }
      @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
      <form class="stack" style="gap: 22px" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <app-field label="Email" [messages]="{ required: 'Enter the email you signed up with.' }"><input appInput type="email" formControlName="email" autocomplete="username" /></app-field>
        <button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Sending…' : sent() ? 'Send it again' : 'Send reset link' }}</button>
      </form>
      <div class="muted">Remembered it? <a routerLink="/login"><strong>Sign in</strong></a></div>
    </app-public-page>
  `
})
export class ForgotPassword {
  private readonly auth = inject(AuthService);
  protected readonly notes: AsideNote[] = [{ title: 'Check your email', text: 'The reset link lasts 24 hours and works once.' }];
  protected readonly saving = signal(false);
  protected readonly sent = signal(false);
  protected readonly error = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({ email: ['', [Validators.required, fullEmail]] });

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.sent.set(false);
    this.error.set('');
    this.auth.forgotPassword(this.form.getRawValue().email).subscribe({
      next: () => { this.saving.set(false); this.sent.set(true); },
      error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); }
    });
  }
}
