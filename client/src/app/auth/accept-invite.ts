import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { AsideNote, AsideNotes } from '../shared/aside-notes';
import { Field, InputDirective, PasswordField } from '../shared/field';
import { fixFieldsText, showServerErrors, splitList } from '../shared/form-errors';
import { PublicPage } from '../shared/public-page';

@Component({
  imports: [ReactiveFormsModule, RouterLink, MatProgressBarModule, AsideNotes, Field, InputDirective, PasswordField, PublicPage],
  template: `
    <app-public-page>
      <app-aside-notes aside heading="Welcome to InternBridge" [notes]="notes()" />
      @if (state() === 'done') {
        <div class="stack" style="gap: 6px"><h1>Your account is ready</h1><div class="muted">Sign in with your email and the password you chose.</div></div>
        <a class="btn" routerLink="/login">Sign in</a>
      } @else if (state() === 'expired') {
        <div class="stack" style="gap: 6px">
          <h1>This link no longer works</h1>
          <div class="muted">It has expired or was already used. Ask the Internship Office to send a new invitation.</div>
        </div>
        <p class="muted">Account set up already? <a routerLink="/login"><b>Sign in</b></a></p>
      } @else if (state() === 'form') {
        <div class="stack" style="gap: 6px"><h1>Set up your account</h1><div class="muted">You were invited as {{ isCompany() ? 'a company contact' : 'a faculty supervisor' }}.</div></div>
        @if (error()) { <div class="notice bad" role="alert"><strong>Your account is not created yet.</strong> {{ error() }}</div> }
        <form class="stack" style="gap: 22px" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <app-field [label]="isCompany() ? 'Job title' : 'Designation'"
            [messages]="{ required: isCompany() ? 'Enter your job title.' : 'Enter your designation, such as Assistant Professor.' }">
            <input appInput formControlName="designation" autocomplete="organization-title" />
          </app-field>
          @if (isCompany()) {
            <app-field label="Phone number" [messages]="{ required: 'Enter your phone number.' }"><input appInput type="tel" formControlName="phone" autocomplete="tel" /></app-field>
          } @else {
          <app-field label="Areas of expertise" hint="Used to suggest suitable interns. Separate each one with a comma."
            [messages]="{ required: 'Enter at least one area.', pattern: 'Enter at least one area.' }">
            <input appInput formControlName="expertise" autocomplete="off" />
          </app-field>
          <app-field label="Most interns at once" [messages]="{ required: 'Enter a number from 1 to 50.' }">
            <input appInput type="number" min="1" max="50" formControlName="maxInterns" />
          </app-field>
          }
          <app-password-field label="Create a password" [isNew]="true" formControlName="password" />
          <button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Creating account…' : 'Create account' }}</button>
        </form>
      } @else { <h1>Checking your link</h1><mat-progress-bar mode="indeterminate" aria-label="Checking" /> }
    </app-public-page>
  `,
  styles: `b { font-weight: 600; }`
})
export class AcceptInvite implements OnInit {
  private readonly auth = inject(AuthService);
  /** Filled from ?token= in the address. */
  readonly token = input<string>();
  protected readonly state = signal<'checking' | 'form' | 'done' | 'expired'>('checking');
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  /** "company" for the contact of a self-arranged host. The API decides the real role from the link. */
  readonly for = input<string>();
  protected readonly isCompany = computed(() => this.for() === 'company');
  protected readonly notes = computed<AsideNote[]>(() => [
    { title: 'Your role', text: this.isCompany()
      ? 'You will review the weekly logs of your intern and evaluate them once, after the internship ends.'
      : 'You will review reports and give marks to the interns assigned to you.' },
    { title: 'Your account', text: 'The Internship Office created this invitation. It works once.' }
  ]);
  protected readonly form = inject(NonNullableFormBuilder).group({
    designation: ['', Validators.required],
    expertise: ['', [Validators.required, Validators.pattern(/.*[^\s,].*/)]],
    maxInterns: [5, [Validators.required, Validators.min(1), Validators.max(50)]],
    phone: ['', Validators.required],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });

  ngOnInit(): void {
    this.auth.checkLink(this.token() ?? '', 'invitation').subscribe(({ status }) => this.state.set(status === 'open' ? 'form' : 'expired'));
    // Only the fields of this kind of invitation are checked.
    const { phone, expertise, maxInterns } = this.form.controls;
    (this.isCompany() ? [expertise, maxInterns] : [phone]).forEach((control) => control.disable());
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    this.error.set(fixFieldsText(this.form));
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    const values = this.form.value;
    const expertise = values.expertise === undefined ? {} : { expertise: splitList(values.expertise) };
    this.auth.acceptInvite({ ...values, ...expertise, token: this.token() ?? '' }).subscribe({
      next: () => this.state.set('done'),
      error: (error: ApiError) => {
        this.saving.set(false);
        if (error.code === 'INVALID_TOKEN' || error.fields['token']) return this.state.set('expired');
        this.error.set(error.message);
        showServerErrors(this.form, error);
      }
    });
  }
}
