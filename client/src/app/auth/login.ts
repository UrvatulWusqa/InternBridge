import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ApiError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { errorText } from '../shared/form-errors';
import { PublicPage } from '../shared/public-page';
import { ResendLink } from './resend-link';

@Component({
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule, PublicPage, ResendLink],
  template: `
    <app-public-page heading="Sign in">
      @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
      @if (unverifiedEmail()) { <app-resend-link [email]="unverifiedEmail()" /> }
      <form class="form" [formGroup]="form" (ngSubmit)="submit()">
        <mat-form-field>
          <mat-label>Email</mat-label>
          <input matInput type="email" formControlName="email" autocomplete="username" />
          <mat-error>{{ errorText(form.controls.email) }}</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Password</mat-label>
          <input matInput type="password" formControlName="password" autocomplete="current-password" />
          <mat-error>{{ errorText(form.controls.password) }}</mat-error>
        </mat-form-field>
        <div class="actions"><button mat-flat-button type="submit" [disabled]="saving()">{{ saving() ? 'Signing in…' : 'Sign in' }}</button></div>
      </form>
      <p style="margin-top: 32px">New here? Sign up as a <a routerLink="/sign-up/student">student</a> or a
        <a routerLink="/sign-up/recruiter">recruiter</a>. Faculty supervisors join by invitation.</p>
    </app-public-page>
  `
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly errorText = errorText;
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly unverifiedEmail = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.unverifiedEmail.set('');
    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => this.router.navigateByUrl(this.auth.homeUrl()),
      error: (error: ApiError) => {
        this.saving.set(false);
        this.error.set(error.message);
        if (error.code === 'EMAIL_NOT_VERIFIED') this.unverifiedEmail.set(this.form.getRawValue().email);
      }
    });
  }
}
