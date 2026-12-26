import { Component, inject, signal } from '@angular/core';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { SentEmail } from '../core/models';
import { AsideNote, AsideNotes } from '../shared/aside-notes';
import { Field, InputDirective, PasswordField } from '../shared/field';
import { FileUpload } from '../shared/file-upload';
import { fixFieldsText, fullAddress, fullEmail, showServerErrors, toFormData } from '../shared/form-errors';
import { PublicPage } from '../shared/public-page';
import { Steps } from '../shared/steps';
import { CheckEmail } from './check-email';

@Component({
  imports: [ReactiveFormsModule, RouterLink, AsideNotes, Field, InputDirective, PasswordField, FileUpload, PublicPage, Steps, CheckEmail],
  template: `
    @if (result(); as done) {
      <app-check-email [result]="done" />
    } @else {
      <app-public-page [width]="520">
        <app-aside-notes aside heading="Before you start" [notes]="notes" />
        <app-steps label="Sign up progress" [steps]="['Your details', 'Company', 'Confirm email']" [current]="step()" />

        @if (step() === 0) {
          <div class="stack" style="gap: 6px"><h1>Company sign up</h1><div class="muted">Start with your own details. All fields are required.</div></div>
          @if (problem()) { <div class="notice bad" role="alert"><strong>Your account is not created yet.</strong> {{ problem() }}</div> }
          <form class="stack" style="gap: 22px" [formGroup]="person" (ngSubmit)="next()" novalidate>
            <app-field label="Full name" [messages]="{ required: 'Enter your full name.' }">
              <input appInput formControlName="name" autocomplete="name" />
            </app-field>
            <app-field label="Job title" [messages]="{ required: 'Enter your job title.' }">
              <input appInput formControlName="designation" autocomplete="organization-title" />
            </app-field>
            <app-field label="Work email" [messages]="{ required: 'Enter your work email.' }">
              <input appInput type="email" formControlName="email" autocomplete="email" />
            </app-field>
            @if (usesPersonalEmail()) {
              <div role="status" class="personal">This looks like a personal email. You can continue, but a company address is easier for the Internship Office to verify.</div>
            }
            <app-field label="Phone number" [messages]="{ required: 'Enter your phone number.', pattern: 'Use 7 to 20 digits, such as 0300 0000000.' }">
              <input appInput type="tel" formControlName="phone" autocomplete="tel" />
            </app-field>
            <app-password-field label="Create a password" [isNew]="true" formControlName="password" />
            <button class="btn btn-large" type="submit">Continue to company details</button>
          </form>
          <div class="muted">Already have an account? <a routerLink="/login"><b>Sign in</b></a><br />
            Are you a student? <a routerLink="/sign-up/student"><b>Go to student sign up</b></a></div>
        } @else {
          <div class="stack" style="gap: 6px"><h1>Company details</h1><div class="muted">The Internship Office uses these to verify your company.</div></div>
          @if (problem()) { <div class="notice bad" role="alert"><strong>Your account is not created yet.</strong> {{ problem() }}</div> }
          <form class="stack" style="gap: 22px" [formGroup]="company" (ngSubmit)="submit()" novalidate>
            <app-field label="Company name" hint="As written on the registration document" [messages]="{ required: 'Enter the company name.' }">
              <input appInput formControlName="companyName" autocomplete="organization" />
            </app-field>
            <fieldset>
              <legend>Which registration number do you have?</legend>
              <div class="types">
                <label class="choice choice-box"><input type="radio" formControlName="registrationType" value="SECP" />SECP</label>
                <label class="choice choice-box"><input type="radio" formControlName="registrationType" value="NTN" />NTN</label>
              </div>
            </fieldset>
            <app-field [label]="company.controls.registrationType.value + ' number'"
              [messages]="{ required: 'Enter the ' + company.controls.registrationType.value + ' number.' }">
              <input appInput formControlName="registrationNo" autocomplete="off" />
            </app-field>
            <app-field label="Company website (optional)">
              <input appInput type="url" formControlName="website" autocomplete="url" />
            </app-field>
            <app-file-upload label="Registration document" requiredText="Choose the registration document." formControlName="document" />
            <div class="row">
              <button class="btn btn-outline btn-large" style="padding: 0 24px" type="button" (click)="step.set(0)">Back</button>
              <button class="btn btn-large" style="flex: 1" type="submit" [disabled]="saving()">{{ saving() ? 'Creating account…' : 'Create account' }}</button>
            </div>
          </form>
        }
      </app-public-page>
    }
  `,
  styles: `
    b { font-weight: 600; }
    .types { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .personal { margin-top: -10px; padding: 12px 14px; border: 1px solid var(--warn-line); border-radius: 8px; background: #fff8e8; color: #5c3d00; font-size: 15px; }
  `
})
export class RecruiterSignUp {
  private readonly auth = inject(AuthService);
  private readonly builder = inject(NonNullableFormBuilder);
  protected readonly step = signal(0);
  protected readonly saving = signal(false);
  protected readonly problem = signal('');
  protected readonly result = signal<SentEmail | null>(null);
  protected readonly notes: AsideNote[] = [
    { title: 'A work email', text: 'Use a company address if you have one. You can use a personal address, but the Internship Office will see a warning.' },
    { title: 'An SECP or NTN number', text: 'One of the two is enough.' },
    { title: 'Your registration document', text: 'A PDF of up to 10 MB.' },
    { title: 'One account per company', line: true, text: 'The same account posts vacancies and evaluates interns.' }
  ];
  protected readonly person = this.builder.group({
    name: ['', Validators.required],
    designation: ['', Validators.required],
    email: ['', [Validators.required, fullEmail]],
    phone: ['', [Validators.required, Validators.pattern(/^\s*\+?[0-9 ()-]{7,20}\s*$/)]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });
  protected readonly company = this.builder.group({
    companyName: ['', Validators.required],
    registrationType: 'SECP',
    registrationNo: ['', Validators.required],
    website: '',
    document: new FormControl<File | null>(null, Validators.required)
  });

  /** An early hint. The officer's warning uses the API's own, longer list. */
  protected usesPersonalEmail(): boolean {
    return /@(gmail|yahoo|hotmail|outlook|live|icloud)\./i.test(this.person.controls.email.value);
  }

  protected next(): void {
    this.person.markAllAsTouched();
    this.problem.set(fixFieldsText(this.person));
    if (this.person.valid) this.step.set(1);
  }

  protected submit(): void {
    this.company.markAllAsTouched();
    this.problem.set(fixFieldsText(this.company));
    if (this.company.invalid || this.saving()) return;
    this.saving.set(true);
    const values = { ...this.person.getRawValue(), ...this.company.getRawValue() };
    this.auth.registerRecruiter(toFormData({ ...values, website: fullAddress(values.website) })).subscribe({
      next: (result) => this.result.set(result),
      error: (error: ApiError) => {
        this.saving.set(false);
        showServerErrors(this.person, error);
        showServerErrors(this.company, error);
        // Go back when the API refused something from the first step, such as an email that is already used.
        if (this.person.invalid) this.step.set(0);
        this.problem.set(`${error.message}.`);
      }
    });
  }
}
