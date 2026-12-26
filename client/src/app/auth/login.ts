import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Field, InputDirective, PasswordField } from '../shared/field';
import { fullEmail } from '../shared/form-errors';
import { PublicPage } from '../shared/public-page';
import { Bridge } from './bridge';

@Component({
  imports: [ReactiveFormsModule, RouterLink, Field, InputDirective, PasswordField, PublicPage, Bridge],
  template: `
    <app-public-page [width]="420">
      <app-bridge aside />
      <div aside class="line">
        <div class="promise">Your internship, from application to final result</div>
        <div class="department">COMSATS Department of Computer Science</div>
      </div>

      <h1>Sign in</h1>
      @if (error()) {
        <div class="notice bad" role="alert">{{ error() }}
          @if (unverifiedEmail()) { <button class="link" type="button" [disabled]="resending()" (click)="resend()">Send a new confirmation link</button> }
        </div>
      }
      @if (resent()) { <div class="notice good" role="status">New link sent. Use the latest email.</div> }
      <form class="stack" style="gap: 24px" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <app-field label="Email" [messages]="{ required: 'Enter the email you signed up with.' }">
          <input appInput type="email" formControlName="email" autocomplete="username" />
        </app-field>
        <app-password-field formControlName="password" />
        <a routerLink="/forgot-password" style="align-self: flex-start; margin-top: -8px"><strong>Forgot your password?</strong></a>
        <button class="btn btn-large" type="submit" [disabled]="saving()">{{ saving() ? 'Signing in…' : 'Sign in' }}</button>
      </form>
      <div class="new">
        <h2>New to InternBridge?</h2>
        <div class="choices">
          <a class="btn btn-outline" routerLink="/sign-up/student">Student sign up</a>
          <a class="btn btn-outline" routerLink="/sign-up/recruiter">Company sign up</a>
        </div>
        <div class="small">Faculty supervisors join from the link in their invitation email.</div>
      </div>
    </app-public-page>
  `,
  styles: `
    .line { display: flex; flex-direction: column; gap: 8px; }
    .promise { font-size: 26px; line-height: 1.25; font-weight: 600; text-wrap: balance; }
    .department { color: var(--dark-muted); }
    .new { display: flex; flex-direction: column; gap: 12px; margin-top: 2px; padding-top: 24px; border-top: 1px solid var(--line); }
    .new h2 { font-size: 17px; }
    .choices { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .choices .btn { min-height: 48px; }
    .notice .link { color: inherit; min-height: 0; }
  `
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly unverifiedEmail = signal('');
  protected readonly resending = signal(false);
  protected readonly resent = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, fullEmail]],
    password: ['', Validators.required]
  });

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.unverifiedEmail.set('');
    this.resent.set(false);
    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => this.router.navigateByUrl(this.auth.homeUrl()),
      error: (error: ApiError) => {
        this.saving.set(false);
        this.error.set(error.code === 'WRONG_LOGIN' ? 'The email or password is incorrect. Check both and try again.' : `${error.message}.`);
        if (error.code === 'EMAIL_NOT_VERIFIED') this.unverifiedEmail.set(this.form.getRawValue().email);
      }
    });
  }

  protected resend(): void {
    this.resending.set(true);
    this.auth.resendVerification(this.unverifiedEmail()).subscribe({
      next: () => { this.resending.set(false); this.error.set(''); this.resent.set(true); },
      error: (error: ApiError) => { this.resending.set(false); this.error.set(error.message); }
    });
  }
}
