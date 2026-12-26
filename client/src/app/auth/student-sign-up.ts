import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { SentEmail } from '../core/models';
import { AsideNote, AsideNotes } from '../shared/aside-notes';
import { Field, InputDirective, PasswordField } from '../shared/field';
import { fixFieldsText, fullEmail, registrationNumber, showServerErrors, STUDENT_EMAIL_DOMAIN, studentEmail } from '../shared/form-errors';
import { PublicPage } from '../shared/public-page';
import { CheckEmail } from './check-email';

@Component({
  imports: [ReactiveFormsModule, RouterLink, AsideNotes, Field, InputDirective, PasswordField, PublicPage, CheckEmail],
  template: `
    @if (result(); as done) {
      <app-check-email [result]="done" />
    } @else {
      <app-public-page>
        <app-aside-notes aside heading="Before you start" [notes]="notes" />
        <div class="stack" style="gap: 6px">
          <h1>Student sign up</h1>
          <div class="muted">All three fields are required. We take your name and program from the student list.</div>
        </div>
        @if (problem(); as p) { <div class="notice bad" role="alert"><strong>{{ p.title }}</strong> {{ p.text }}</div> }
        <form class="stack" style="gap: 22px" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <app-field label="Registration number" hint="For example, FA23-BCS-101" [messages]="{ required: 'Enter your registration number.', registrationNo: 'Enter it like FA23-BCS-101.' }">
            <input appInput formControlName="registrationNo" autocomplete="off" autocapitalize="characters" />
          </app-field>
          <app-field label="University email" [hint]="'Your registration number, then @' + domain" [messages]="{ required: 'Enter your university email.', studentEmail: 'Use your own registration number, then @' + domain + '.' }">
            <input appInput type="email" formControlName="email" autocomplete="email" />
          </app-field>
          <app-password-field label="Create a password" [isNew]="true" formControlName="password" />
          <button class="btn btn-large" type="submit" [disabled]="saving()">{{ saving() ? 'Creating account…' : 'Create account' }}</button>
        </form>
        <div class="muted">Already have an account? <a routerLink="/login"><b>Sign in</b></a><br />
          Signing up for a company? <a routerLink="/sign-up/recruiter"><b>Go to company sign up</b></a></div>
      </app-public-page>
    }
  `,
  styles: `b { font-weight: 600; }`
})
export class StudentSignUp {
  private readonly auth = inject(AuthService);
  protected readonly domain = STUDENT_EMAIL_DOMAIN;
  protected readonly saving = signal(false);
  protected readonly problem = signal<{ title: string; text: string } | null>(null);
  protected readonly result = signal<SentEmail | null>(null);
  protected readonly notes: AsideNote[] = [
    { title: 'Your registration number', text: 'It is printed on your student card.' },
    { title: 'Your university email', text: 'You need to open it to confirm your account.' },
    { title: 'Who can sign up', line: true,
      text: 'Students on the Internship Office list with at least four completed semesters and a CGPA of 2.0 or higher.' }
  ];
  protected readonly form = inject(NonNullableFormBuilder).group({
    registrationNo: ['', [Validators.required, registrationNumber]],
    email: ['', [Validators.required, fullEmail, studentEmail]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });

  constructor() {
    // The email rule depends on the registration number, so it is checked again when that changes.
    this.form.controls.registrationNo.valueChanges.pipe(takeUntilDestroyed())
      .subscribe(() => this.form.controls.email.updateValueAndValidity());
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    this.problem.set(null);
    if (this.form.invalid) return this.showFieldProblem();
    if (this.saving()) return;
    this.saving.set(true);
    this.auth.registerStudent(this.form.getRawValue()).subscribe({
      next: (result) => this.result.set(result),
      error: (error: ApiError) => {
        this.saving.set(false);
        showServerErrors(this.form, error);
        if (error.code === 'NOT_ON_LIST') {
          this.problem.set({
            title: "These details don't match the student list.",
            text: 'Check your registration number and email. If both are right, contact the Internship Office.'
          });
        } else if (error.code === 'INVALID_INPUT') {
          this.showFieldProblem();
        } else {
          this.problem.set({ title: 'Your account is not created yet.', text: `${error.message}.` });
        }
      }
    });
  }

  private showFieldProblem(): void {
    this.problem.set({ title: 'Your account is not created yet.', text: fixFieldsText(this.form) });
  }
}
