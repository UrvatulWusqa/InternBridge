import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ApiError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { errorText, showServerErrors } from '../shared/form-errors';
import { PublicPage } from '../shared/public-page';

@Component({
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule, PublicPage],
  template: `
    <app-public-page heading="Accept your invitation" intro="Set a password and tell the Internship Office which interns suit you.">
      @if (done()) {
        <div class="notice good" role="status">Your account is ready.</div>
        <a routerLink="/login">Sign in</a>
      } @else {
        @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
        <form class="form" [formGroup]="form" (ngSubmit)="submit()">
          <mat-form-field>
            <mat-label>Designation</mat-label>
            <input matInput formControlName="designation" placeholder="Assistant Professor" />
            <mat-error>{{ errorText(form.controls.designation) }}</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Areas of expertise</mat-label>
            <input matInput formControlName="expertise" placeholder="Web development, Data science" />
            <mat-hint>Separate them with commas</mat-hint>
            <mat-error>{{ errorText(form.controls.expertise) }}</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Most interns at one time</mat-label>
            <input matInput type="number" min="1" max="50" formControlName="maxInterns" />
            <mat-error>{{ errorText(form.controls.maxInterns) }}</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Password</mat-label>
            <input matInput type="password" formControlName="password" autocomplete="new-password" />
            <mat-hint>At least 8 characters</mat-hint>
            <mat-error>{{ errorText(form.controls.password) }}</mat-error>
          </mat-form-field>
          <div class="actions">
            <button mat-flat-button type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Create my account' }}</button>
          </div>
        </form>
      }
    </app-public-page>
  `
})
export class AcceptInvite {
  private readonly auth = inject(AuthService);
  /** Filled from ?token= in the address. */
  readonly token = input<string>();
  protected readonly errorText = errorText;
  protected readonly saving = signal(false);
  protected readonly done = signal(false);
  protected readonly error = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({
    designation: ['', Validators.required],
    expertise: ['', [Validators.required, Validators.pattern(/[^\s,]/)]],
    maxInterns: [5, [Validators.required, Validators.min(1), Validators.max(50)]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    const values = this.form.getRawValue();
    const expertise = values.expertise.split(',').map((area) => area.trim()).filter(Boolean);
    this.auth.acceptInvite({ ...values, expertise, token: this.token() ?? '' }).subscribe({
      next: () => this.done.set(true),
      error: (error: ApiError) => {
        this.saving.set(false);
        this.error.set(error.fields['token'] ?? error.message);
        showServerErrors(this.form, error);
      }
    });
  }
}
