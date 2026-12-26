import { Component, inject, signal } from '@angular/core';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ApiError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { SentEmail } from '../core/models';
import { FileUpload } from '../shared/file-upload';
import { errorText, showServerErrors, toFormData } from '../shared/form-errors';
import { PublicPage } from '../shared/public-page';
import { CheckInbox } from './check-inbox';

@Component({
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule,
    PublicPage, CheckInbox, FileUpload],
  template: `
    <app-public-page heading="Recruiter sign-up"
      intro="Confirm your work email first. The Internship Office then reviews your company before you can post vacancies.">
      @if (result(); as done) {
        <app-check-inbox [result]="done" />
      } @else {
        @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
        <form class="form" [formGroup]="form" (ngSubmit)="submit()">
          <h2>About you</h2>
          <div class="form-row">
            <mat-form-field>
              <mat-label>Full name</mat-label>
              <input matInput formControlName="name" autocomplete="name" />
              <mat-error>{{ errorText(form.controls.name) }}</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Designation</mat-label>
              <input matInput formControlName="designation" autocomplete="organization-title" />
              <mat-error>{{ errorText(form.controls.designation) }}</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Work email</mat-label>
              <input matInput type="email" formControlName="email" autocomplete="username" />
              <mat-error>{{ errorText(form.controls.email) }}</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Phone</mat-label>
              <input matInput type="tel" formControlName="phone" autocomplete="tel" />
              <mat-error>{{ errorText(form.controls.phone) }}</mat-error>
            </mat-form-field>
          </div>
          <mat-form-field>
            <mat-label>Password</mat-label>
            <input matInput type="password" formControlName="password" autocomplete="new-password" />
            <mat-hint>At least 8 characters</mat-hint>
            <mat-error>{{ errorText(form.controls.password) }}</mat-error>
          </mat-form-field>

          <h2 style="margin-top: 20px">About the company</h2>
          <mat-form-field>
            <mat-label>Company name</mat-label>
            <input matInput formControlName="companyName" autocomplete="organization" />
            <mat-error>{{ errorText(form.controls.companyName) }}</mat-error>
          </mat-form-field>
          <div class="form-row">
            <mat-form-field>
              <mat-label>Number type</mat-label>
              <mat-select formControlName="registrationType">
                <mat-option value="SECP">SECP</mat-option>
                <mat-option value="NTN">NTN</mat-option>
              </mat-select>
              <mat-error>{{ errorText(form.controls.registrationType) }}</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Registration number</mat-label>
              <input matInput formControlName="registrationNo" autocomplete="off" />
              <mat-error>{{ errorText(form.controls.registrationNo) }}</mat-error>
            </mat-form-field>
          </div>
          <mat-form-field>
            <mat-label>Website (optional)</mat-label>
            <input matInput type="url" formControlName="website" placeholder="https://" />
            <mat-error>{{ errorText(form.controls.website) }}</mat-error>
          </mat-form-field>
          <app-file-upload formControlName="document" label="Registration document" hint="PDF of the SECP or NTN certificate" />
          <div class="actions" style="margin-top: 20px">
            <button mat-flat-button type="submit" [disabled]="saving()">{{ saving() ? 'Creating account…' : 'Create account' }}</button>
            <a routerLink="/login">I already have an account</a>
          </div>
        </form>
      }
    </app-public-page>
  `
})
export class RecruiterSignUp {
  private readonly auth = inject(AuthService);
  protected readonly errorText = errorText;
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly result = signal<SentEmail | null>(null);
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', Validators.required],
    designation: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', Validators.required],
    password: ['', [Validators.required, Validators.minLength(8)]],
    companyName: ['', Validators.required],
    registrationType: ['', Validators.required],
    registrationNo: ['', Validators.required],
    website: [''],
    document: new FormControl<File | null>(null, Validators.required)
  });

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.auth.registerRecruiter(toFormData(this.form.getRawValue())).subscribe({
      next: (result) => this.result.set(result),
      error: (error: ApiError) => {
        this.saving.set(false);
        this.error.set(error.message);
        showServerErrors(this.form, error);
      }
    });
  }
}
