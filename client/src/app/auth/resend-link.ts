import { Component, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { ApiError } from '../core/api.service';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-resend-link',
  imports: [MatButtonModule],
  template: `
    <div class="actions" style="margin-bottom: 16px">
      <button mat-stroked-button type="button" [disabled]="saving()" (click)="send()">Send the confirmation email again</button>
      <span role="status">{{ message() }}</span>
    </div>
  `
})
export class ResendLink {
  private readonly auth = inject(AuthService);
  readonly email = input.required<string>();
  protected readonly saving = signal(false);
  protected readonly message = signal('');

  protected send(): void {
    this.saving.set(true);
    this.auth.resendVerification(this.email()).subscribe({
      next: () => { this.saving.set(false); this.message.set('Sent. Check your inbox and spam folder.'); },
      error: (error: ApiError) => { this.saving.set(false); this.message.set(error.message); }
    });
  }
}
