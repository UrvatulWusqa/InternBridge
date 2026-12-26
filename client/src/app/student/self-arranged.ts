import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { MODES } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { today } from '../shared/day';
import { Field, InputDirective } from '../shared/field';
import { fixFieldsText, fullAddress, fullEmail, showServerErrors } from '../shared/form-errors';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';

@Component({
  imports: [ReactiveFormsModule, RouterLink, Field, InputDirective, PageHeader, Panel],
  template: `
    <app-page-header heading="Request a self-arranged internship" intro="The Internship Office must approve it before you start."
      backLink="/student/vacancies" backText="Vacancies" />
    @if (error()) { <div class="notice bad" role="alert"><strong>Your request is not sent yet.</strong> {{ error() }}</div> }
    <div class="with-side">
      <form class="stack-wide" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <app-panel heading="Company and contact">
          <div class="two">
            <app-field label="Company name" [messages]="{ required: 'Enter the company name.' }"><input appInput formControlName="companyName" /></app-field>
            <app-field label="Website (optional)"><input appInput type="url" formControlName="website" /></app-field>
            <app-field label="Number type"><select appInput formControlName="registrationType"><option>SECP</option><option>NTN</option></select></app-field>
            <app-field [label]="form.controls.registrationType.value + ' number (optional)'"><input appInput formControlName="registrationNo" /></app-field>
            <p class="small wide">Leave the number empty if you do not know it. The office will find it.</p>
            <app-field label="Contact person" [messages]="{ required: 'Enter the name of your contact.' }"><input appInput formControlName="contactName" /></app-field>
            <app-field label="Contact email" [messages]="{ required: 'Enter the email of your contact.' }"><input appInput type="email" formControlName="contactEmail" /></app-field>
          </div>
        </app-panel>
        <app-panel heading="Internship">
          <div class="stack" style="gap: 20px">
            <div class="two">
              <app-field label="Your role" [messages]="{ required: 'Enter your role.' }"><input appInput formControlName="role" /></app-field>
              <app-field label="Mode"><select appInput formControlName="mode">@for (m of modes; track m) { <option>{{ m }}</option> }</select></app-field>
              <app-field label="Start date" [messages]="{ required: 'Choose the start date.' }"><input appInput type="date" [min]="today" formControlName="startDate" /></app-field>
              <app-field label="End date" [messages]="{ required: 'Choose the end date.' }"><input appInput type="date" [min]="today" formControlName="endDate" /></app-field>
              <app-field label="Site supervisor" [messages]="{ required: 'Enter the name of your supervisor.' }"><input appInput formControlName="supervisorName" /></app-field>
              <app-field label="Hours a week" [messages]="{ required: 'Enter the hours.' }"><input appInput type="number" min="1" max="60" formControlName="hoursPerWeek" /></app-field>
            </div>
            <app-field label="What will you work on?" hint="The work must be technical, such as development, testing or data analysis."
              [messages]="{ required: 'Describe the work.' }"><textarea appInput rows="3" maxlength="2000" formControlName="description"></textarea></app-field>
            <div class="row">
              <button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Sending…' : 'Send request' }}</button>
              <a class="btn btn-outline" routerLink="/student/vacancies">Cancel</a>
            </div>
          </div>
        </app-panel>
      </form>
      <app-panel heading="Before you send">
        <div class="stack" style="gap: 12px">
          <p>The internship must last at least 6 weeks.</p>
          <p>The company contact will be invited to InternBridge to evaluate you.</p>
          <p>Writing, data entry, customer support and design work are not accepted.</p>
          <p>While your request is waiting, you cannot accept an offer. Approval withdraws your open applications.</p>
        </div>
      </app-panel>
    </div>
  `,
  styles: `.wide { grid-column: 1 / -1; margin-top: -10px; }`
})
export class SelfArranged {
  private readonly placements = inject(PlacementService);
  private readonly router = inject(Router);
  protected readonly modes = MODES;
  protected readonly today = today();
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({
    companyName: ['', Validators.required], website: '', registrationType: 'SECP', registrationNo: '',
    contactName: ['', Validators.required], contactEmail: ['', [Validators.required, fullEmail]],
    role: ['', Validators.required], mode: 'On-site', startDate: ['', Validators.required], endDate: ['', Validators.required],
    supervisorName: ['', Validators.required], hoursPerWeek: [40, [Validators.required, Validators.min(1), Validators.max(60)]],
    description: ['', Validators.required]
  });

  protected submit(): void {
    this.form.markAllAsTouched();
    this.error.set(fixFieldsText(this.form));
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    const values = this.form.getRawValue();
    this.placements.requestSelfArranged({ ...values, website: fullAddress(values.website) }).subscribe({
      next: () => this.router.navigateByUrl('/student/internship'),
      error: (error: ApiError) => {
        this.saving.set(false);
        this.error.set(error.message);
        showServerErrors(this.form, error);
      }
    });
  }
}
