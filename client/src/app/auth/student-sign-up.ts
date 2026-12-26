import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ApiError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { SentEmail } from '../core/models';
import { errorText, showServerErrors } from '../shared/form-errors';
import { PublicPage } from '../shared/public-page';
import { CheckInbox } from './check-inbox';

@Component({
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule, PublicPage, CheckInbox],
  template: `
    <app-public-page heading="Student sign-up"
      intro="Use the registration number and university email that the Internship Office has on its list. You need four completed semesters and a CGPA of 2.0.">
      @if (result(); as done) {
        <app-check-inbox [result]="done" />
      } @else {
        @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
        <form class="form" [formGroup]="form" (ngSubmit)="submit()">
          <mat-form-field>
            <mat-label>Registration number</mat-label>
            <input matInput formControlName="registrationNo" placeholder="FA23-BCS-001" autocomplete="off" />
            <mat-error>{{ errorText(form.controls.registrationNo) }}</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>University email</mat-label>
            <input matInput type="email" formControlName="email" autocomplete="username" />
            <mat-error>{{ errorText(form.controls.email) }}</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Password</mat-label>
            <input matInput type="password" formControlName="password" autocomplete="new-password" />
            <mat-hint>At least 8 characters</mat-hint>
            <mat-error>{{ errorText(form.controls.password) }}</mat-error>
          </mat-form-field>
          <div class="actions">
            <button mat-flat-button type="submit" [disabled]="saving()">{{ saving() ? 'Creating account…' : 'Create account' }}</button>
            <a routerLink="/login">I already have an account</a>
          </div>
        </form>
      }
    </app-public-page>
  `
})
export class StudentSignUp {
  private readonly auth = inject(AuthService);
  protected readonly errorText = errorText;
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly result = signal<SentEmail | null>(null);
  protected readonly form = inject(NonNullableFormBuilder).group({
    registrationNo: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.auth.registerStudent(this.form.getRawValue()).subscribe({
      next: (result) => this.result.set(result),
      error: (error: ApiError) => {
        this.saving.set(false);
        this.error.set(error.message);
        showServerErrors(this.form, error);
      }
    });
  }
}
