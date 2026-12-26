import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ApiError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { PublicPage } from '../shared/public-page';

@Component({
  imports: [RouterLink, MatProgressBarModule, PublicPage],
  template: `
    <app-public-page heading="Confirm your email">
      @if (error()) {
        <div class="notice bad" role="alert">{{ error() }}</div>
        <p>If you have already confirmed your email, just sign in. Otherwise sign in to ask for a new link.</p>
        <a routerLink="/login">Go to the sign-in page</a>
      } @else if (role()) {
        <div class="notice good" role="status">Your email is confirmed.</div>
        @if (role() === 'recruiter') { <p>The Internship Office will now review your company. You can sign in to follow its status.</p> }
        <a routerLink="/login">Sign in</a>
      } @else {
        <mat-progress-bar mode="indeterminate" aria-label="Confirming" />
      }
    </app-public-page>
  `
})
export class VerifyEmail implements OnInit {
  private readonly auth = inject(AuthService);
  /** Filled from ?token= in the address. */
  readonly token = input<string>();
  protected readonly error = signal('');
  protected readonly role = signal('');

  ngOnInit(): void {
    this.auth.verifyEmail(this.token() ?? '').subscribe({
      next: ({ role }) => this.role.set(role),
      error: (error: ApiError) => this.error.set(error.code === 'INVALID_INPUT' ? 'This link is not complete.' : error.message)
    });
  }
}
