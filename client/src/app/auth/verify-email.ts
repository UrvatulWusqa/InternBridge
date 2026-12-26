import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { SentEmail } from '../core/models';
import { AsideNote, AsideNotes } from '../shared/aside-notes';
import { PasswordField } from '../shared/field';
import { PublicPage } from '../shared/public-page';
import { StatusBadge } from '../shared/status-badge';
import { CheckEmail } from './check-email';

/**
 * Opening this page never confirms anything, because mail scanners open links before people do.
 * The person confirms with the password they chose at sign up.
 */
@Component({
  imports: [ReactiveFormsModule, RouterLink, MatProgressBarModule, AsideNotes, PasswordField, PublicPage, StatusBadge, CheckEmail],
  template: `
    @if (renewed(); as result) {
      <app-check-email [result]="result" />
    } @else {
      <app-public-page>
        <app-aside-notes aside [heading]="state() === 'confirmed' ? 'What happens next' : 'About this link'" [notes]="state() === 'confirmed' ? nextNotes : linkNotes" />
        @switch (state()) {
          @case ('open') {
            <div class="stack" style="gap: 6px">
              <h1>Confirm your email</h1>
              <div class="muted">Enter the password you chose at sign up to confirm <strong>{{ email() }}</strong>.</div>
            </div>
            @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
            <form class="stack" style="gap: 22px" [formGroup]="form" (ngSubmit)="confirm()" novalidate>
              <app-password-field formControlName="password" />
              <button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Confirming…' : 'Confirm my email' }}</button>
            </form>
            <p class="muted">Forgot it? <a routerLink="/forgot-password"><b>Choose a new password</b></a></p>
          }
          @case ('confirmed') {
            <app-status-badge status="Confirmed" />
            <div class="stack" style="gap: 6px">
              <h1>Your email is confirmed</h1>
              <div class="muted">Your account is ready and you are signed in.</div>
            </div>
            <a class="btn" [routerLink]="auth.homeUrl()">Open InternBridge</a>
          }
          @case ('done') {
            <div class="stack" style="gap: 6px">
              <h1>This email is already confirmed</h1>
              <div class="muted">You don't need this link any more. Sign in with your email and password.</div>
            </div>
            <a class="btn" routerLink="/login">Sign in</a>
          }
          @case ('expired') {
            <div class="stack" style="gap: 6px">
              <h1>This link no longer works</h1>
              <div class="muted">It has expired, or a newer link replaced it. We can send a new one to <strong>{{ email() }}</strong>.</div>
            </div>
            @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
            <button class="btn" type="button" [disabled]="saving()" (click)="renew()">{{ saving() ? 'Sending…' : 'Send a new link' }}</button>
          }
          @case ('unknown') {
            <div class="stack" style="gap: 6px">
              <h1>This link is not complete</h1>
              <div class="muted">Open it again from the email, or copy the whole address. You can also sign in to get a new link.</div>
            </div>
            <a class="btn" routerLink="/login">Sign in</a>
          }
          @default { <h1>Checking your link</h1><mat-progress-bar mode="indeterminate" aria-label="Checking" /> }
        }
      </app-public-page>
    }
  `,
  styles: `b, strong { font-weight: 600; } strong { overflow-wrap: anywhere; }`
})
export class VerifyEmail implements OnInit {
  protected readonly auth = inject(AuthService);
  /** Filled from ?token= in the address. */
  readonly token = input<string>();
  protected readonly state = signal<'checking' | 'open' | 'confirmed' | 'done' | 'expired' | 'unknown'>('checking');
  private readonly linkEmail = signal<string | undefined>(undefined);
  protected readonly email = computed(() => this.linkEmail() ?? 'your email');
  protected readonly renewed = signal<SentEmail | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly nextNotes: AsideNote[] = [
    { title: 'Students', text: 'Complete your profile to start applying.' },
    { title: 'Companies', text: 'Follow the Internship Office review on your dashboard.' }
  ];
  protected readonly linkNotes: AsideNote[] = [
    { title: 'Why we ask for your password', text: 'It shows that you are the person who signed up.' },
    { title: 'Links expire', text: 'Each confirmation link lasts 24 hours, and only the newest one works.' },
    { title: 'You did not sign up?', text: 'Ignore the email. The account stays closed without the password.' }
  ];
  protected readonly form = inject(NonNullableFormBuilder).group({ password: ['', Validators.required] });

  ngOnInit(): void { this.check(); }

  private check(): void {
    this.auth.checkLink(this.token() ?? '', 'verify-email').subscribe(({ status, email }) => {
      this.linkEmail.set(email);
      this.state.set(status);
    });
  }

  protected confirm(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.auth.verifyEmail(this.token() ?? '', this.form.getRawValue().password).subscribe({
      next: () => this.state.set('confirmed'),
      error: (error: ApiError) => {
        this.saving.set(false);
        if (error.code === 'INVALID_TOKEN') return this.check(); // It ended while this page was open.
        this.error.set(error.code === 'WRONG_PASSWORD' ? 'This is not the password you chose at sign up. If you signed up more than once, use the latest one.' : `${error.message}.`);
      }
    });
  }

  protected renew(): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.auth.renewLink(this.token() ?? '').subscribe({
      next: (result) => { this.saving.set(false); this.renewed.set(result); },
      error: (error: ApiError) => { this.saving.set(false); this.error.set(`${error.message}.`); }
    });
  }
}
