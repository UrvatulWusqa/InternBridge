import { Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { SentEmail } from '../core/models';
import { AsideNote, AsideNotes } from '../shared/aside-notes';
import { PublicPage } from '../shared/public-page';

/** Replaces a sign-up page once the account exists, and the expired link page once a new link was requested. */
@Component({
  selector: 'app-check-email',
  imports: [RouterLink, AsideNotes, PublicPage],
  template: `
    <app-public-page>
      <app-aside-notes aside heading="What happens next" [notes]="notes" />
      <svg viewBox="0 0 72 56" aria-hidden="true" width="72" height="56">
        <rect x="2" y="2" width="68" height="52" rx="6" fill="#E3EEF0" stroke="#0B6170" stroke-width="3" />
        <path d="M5 8 L36 32 L67 8" fill="none" stroke="#0B6170" stroke-width="3" />
      </svg>
      <div class="stack" style="gap: 10px">
        <h1>Check your email</h1>
        @if (isRetry()) {
          <div>If <strong>{{ result().email }}</strong> is waiting for confirmation, a new link is on its way.</div>
        } @else if (result().emailSent) {
          <div>We sent a confirmation link to <strong>{{ result().email }}</strong>. Open it to finish creating your account.</div>
        } @else {
          <div class="notice warn" role="alert">Your account was created, but the email to <strong>{{ result().email }}</strong> could not be sent. Send a new link below.</div>
        }
        <div class="muted">The link works once and expires after 24 hours.</div>
      </div>
      <div class="again">
        <h2>No email after a few minutes?</h2>
        <div>Look in your spam and Promotions folders first, then send a new link.</div>
        <button class="btn btn-outline" type="button" [disabled]="saving()" (click)="send()">Send a new link</button>
        <div role="status">
          @if (sent()) { <span class="sent">New link sent. Use the latest email.</span> }
          @if (error()) { <span class="failed">{{ error() }}</span> }
        </div>
      </div>
      <div class="muted">Confirmed already? <a routerLink="/login"><strong>Sign in</strong></a></div>
    </app-public-page>
  `,
  styles: `
    strong { font-weight: 600; overflow-wrap: anywhere; }
    .again { padding-top: 22px; border-top: 1px solid var(--line); display: flex; flex-direction: column; align-items: flex-start; gap: 14px; }
    .again h2 { font-size: 17px; }
    .again .btn { min-height: 48px; padding: 0 22px; }
    .sent { color: var(--good); font-weight: 600; }
    .failed { color: var(--error); }
  `
})
export class CheckEmail {
  private readonly auth = inject(AuthService);
  readonly result = input.required<SentEmail>();
  /** True after asking for a new link, when the API does not say whether the email exists. */
  readonly isRetry = input(false);
  protected readonly saving = signal(false);
  protected readonly sent = signal(false);
  protected readonly error = signal('');
  protected readonly notes: AsideNote[] = [
    { title: 'Students', text: 'Confirm your email, sign in, then complete your profile to start applying.' },
    { title: 'Companies', line: true, text: 'Confirm your email, then the Internship Office reviews your company. You can post vacancies once it is approved.' }
  ];

  protected send(): void {
    this.saving.set(true);
    this.sent.set(false);
    this.error.set('');
    this.auth.resendVerification(this.result().email).subscribe({
      next: () => { this.saving.set(false); this.sent.set(true); },
      error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); }
    });
  }
}
