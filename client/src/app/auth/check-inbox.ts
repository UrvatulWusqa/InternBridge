import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SentEmail } from '../core/models';
import { ResendLink } from './resend-link';

/** Shown after both kinds of sign-up. */
@Component({
  selector: 'app-check-inbox',
  imports: [ResendLink, RouterLink],
  template: `
    @if (result().emailSent) {
      <div class="notice good" role="status">Your account was created. We sent a confirmation link to {{ result().email }}.</div>
    } @else {
      <div class="notice warn" role="alert">Your account was created, but the confirmation email could not be sent. Try again below.</div>
    }
    <app-resend-link [email]="result().email" />
    <a routerLink="/login">Go to the sign-in page</a>
  `
})
export class CheckInbox {
  readonly result = input.required<SentEmail>();
}
