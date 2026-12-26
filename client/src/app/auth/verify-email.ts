import { Component, OnInit, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ApiError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { AsideNote, AsideNotes } from '../shared/aside-notes';
import { Field, InputDirective } from '../shared/field';
import { fullEmail } from '../shared/form-errors';
import { PublicPage } from '../shared/public-page';
import { StatusBadge } from '../shared/status-badge';
import { CheckEmail } from './check-email';

@Component({
  imports: [ReactiveFormsModule, RouterLink, MatProgressBarModule, AsideNotes, Field, InputDirective, PublicPage, StatusBadge, CheckEmail],
  template: `
    @if (state() === 'resent') {
      <app-check-email [result]="{ email: form.getRawValue().email, emailSent: true }" [isRetry]="true" />
    } @else if (state() === 'confirmed') {
      <app-public-page>
        <app-aside-notes aside heading="What happens next" [notes]="nextNotes" />
        <app-status-badge status="Confirmed" />
        <div class="stack" style="gap: 6px">
          <h1>Your email is confirmed</h1>
          <div class="muted">Your account is ready. Sign in with the email and password you chose.</div>
        </div>
        <a class="btn" routerLink="/login">Sign in</a>
      </app-public-page>
    } @else if (state() === 'expired') {
      <app-public-page>
        <app-aside-notes aside heading="Why this happens" [notes]="expiredNotes" />
        <div class="stack" style="gap: 6px">
          <h1>This link no longer works</h1>
          <div class="muted">It has expired or was already used. Enter your email and we will send a new one.</div>
        </div>
        @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
        <form class="stack" style="gap: 22px" [formGroup]="form" (ngSubmit)="resend()" novalidate>
          <app-field label="Email" [messages]="{ required: 'Enter the email you signed up with.' }">
            <input appInput type="email" formControlName="email" autocomplete="email" />
          </app-field>
          <button class="btn" type="submit" [disabled]="saving()">Send a new link</button>
        </form>
        <p class="muted">Confirmed already? <a routerLink="/login"><b>Sign in</b></a></p>
      </app-public-page>
    } @else {
      <app-public-page>
        <h1>Confirming your email</h1>
        @if (error()) {
          <div class="notice bad" role="alert">{{ error() }}</div>
          <button class="btn" type="button" (click)="verify()">Try again</button>
        } @else { <mat-progress-bar mode="indeterminate" aria-label="Confirming" /> }
      </app-public-page>
    }
  `,
  styles: `b { font-weight: 600; }`
})
export class VerifyEmail implements OnInit {
  private readonly auth = inject(AuthService);
  /** Filled from ?token= in the address. */
  readonly token = input<string>();
  protected readonly state = signal<'checking' | 'confirmed' | 'expired' | 'resent'>('checking');
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly nextNotes: AsideNote[] = [
    { title: 'Students', text: 'Sign in and complete your profile to start applying.' },
    { title: 'Companies', text: 'Sign in to follow the Internship Office review.' }
  ];
  protected readonly expiredNotes: AsideNote[] = [
    { title: 'Links expire', text: 'Each confirmation link lasts 24 hours.' },
    { title: 'Links work once', text: 'If you have already confirmed your email, you can sign in.' }
  ];
  protected readonly form = inject(NonNullableFormBuilder).group({ email: ['', [Validators.required, fullEmail]] });

  ngOnInit(): void { this.verify(); }

  protected verify(): void {
    this.error.set('');
    this.auth.verifyEmail(this.token() ?? '').subscribe({
      next: () => this.state.set('confirmed'),
      error: (error: ApiError) => {
        // A connection problem does not use up the link, so offer to try again.
        if (error.status === 400) this.state.set('expired');
        else this.error.set(error.message);
      }
    });
  }

  protected resend(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.auth.resendVerification(this.form.getRawValue().email).subscribe({
      next: () => this.state.set('resent'),
      error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); }
    });
  }
}
