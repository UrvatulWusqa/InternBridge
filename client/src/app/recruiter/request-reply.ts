import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormControl, FormRecord, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiError } from '../core/api.service';
import { CompanyService } from '../core/company.service';
import { Company, RequestItem, RequestKey } from '../core/models';
import { Field, InputDirective } from '../shared/field';
import { FileUpload } from '../shared/file-upload';
import { fixFieldsText, fullAddress, showServerErrors, toFormData } from '../shared/form-errors';
import { Panel } from '../shared/panel';
import { itemTitle, requestedItems } from '../shared/request-notice';

/** The answers that each item needs. */
const FIELDS: Record<RequestKey, string[]> = {
  document: ['document'], additionalDocument: ['additionalDocument'], registrationNo: ['registrationType', 'registrationNo'],
  name: ['name'], website: ['website'], contact: ['contactName', 'designation', 'phone'], other: ['other']
};

/** The form for exactly what the Internship Office asked for. */
@Component({
  selector: 'app-request-reply',
  imports: [ReactiveFormsModule, Field, InputDirective, FileUpload, Panel],
  template: `
    <app-panel heading="Your answer">
      <form class="stack" style="gap: 24px" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        @for (item of items; track item.key) {
          <fieldset class="stack" style="gap: 10px">
            <legend>{{ title(item) }}</legend>
            @if (item.note) { <p class="small text">{{ item.note }}</p> }
            @switch (item.key) {
              @case ('document') { <app-file-upload label="New registration document" formControlName="document" requiredText="Choose a PDF." /> }
              @case ('additionalDocument') { <app-file-upload [label]="item.detail ?? 'Document'" formControlName="additionalDocument" requiredText="Choose a PDF." /> }
              @case ('registrationNo') {
                <div class="two">
                  <app-field label="Number type" [hint]="'Now: ' + company().registrationType"><select appInput formControlName="registrationType"><option>SECP</option><option>NTN</option></select></app-field>
                  <app-field [label]="form.controls['registrationType'].value + ' number'" [hint]="'Now: ' + company().registrationNo"><input appInput formControlName="registrationNo" /></app-field>
                </div>
              }
              @case ('name') { <app-field label="Company name" [hint]="'Now: ' + company().name"><input appInput maxlength="150" formControlName="name" /></app-field> }
              @case ('website') { <app-field label="Website" [hint]="'Now: ' + (company().website || 'not given')"><input appInput type="url" formControlName="website" /></app-field> }
              @case ('contact') {
                <div class="two">
                  <app-field label="Contact name"><input appInput maxlength="100" formControlName="contactName" /></app-field>
                  <app-field label="Job title"><input appInput maxlength="100" formControlName="designation" /></app-field>
                  <app-field label="Phone number"><input appInput type="tel" formControlName="phone" /></app-field>
                </div>
              }
              @case ('other') { <app-field [label]="item.detail ?? 'Answer'"><textarea appInput rows="3" maxlength="1000" formControlName="other"></textarea></app-field> }
            }
          </fieldset>
        }
        <app-field label="Message to the Internship Office (optional)"><textarea appInput rows="3" maxlength="1000" formControlName="message"></textarea></app-field>
        @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
        <div class="row"><button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Sending…' : 'Send for review' }}</button></div>
      </form>
    </app-panel>
  `
})
export class RequestReply implements OnInit {
  private readonly companies = inject(CompanyService);
  readonly company = input.required<Company>();
  readonly sent = output<Company>();
  protected readonly title = itemTitle;
  protected items: RequestItem[] = [];
  protected readonly form = new FormRecord<FormControl<string | File | null>>({ message: new FormControl('') });
  protected readonly saving = signal(false);
  protected readonly error = signal('');

  ngOnInit(): void {
    this.items = requestedItems(this.company());
    // Contact details are filled in, because often only one of them is wrong.
    const { registrationType, contact } = this.company();
    const known: Record<string, string | undefined> =
      { registrationType, contactName: contact?.name, designation: contact?.designation, phone: contact?.phone };
    for (const field of this.items.flatMap(({ key }) => FIELDS[key])) {
      this.form.addControl(field, new FormControl<string | File | null>(known[field] ?? null, Validators.required));
    }
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    this.error.set(fixFieldsText(this.form));
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    const values = this.form.getRawValue();
    if (typeof values['website'] === 'string') values['website'] = fullAddress(values['website']);
    this.companies.reply(this.company()._id, toFormData(values)).subscribe({
      next: (company) => { this.saving.set(false); this.sent.emit(company); },
      error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); showServerErrors(this.form, error); }
    });
  }
}
