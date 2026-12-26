import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiError } from '../core/api.service';
import { CompanyService } from '../core/company.service';
import { FileService } from '../core/file.service';
import { Company } from '../core/models';
import { Field, InputDirective } from '../shared/field';
import { FileUpload } from '../shared/file-upload';
import { fullAddress, showServerErrors, toFormData } from '../shared/form-errors';
import { ListState } from '../shared/list-state';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { StatusBadge } from '../shared/status-badge';
import { Steps } from '../shared/steps';
import { companyStatusText } from './company-status-text';

@Component({
  imports: [ReactiveFormsModule, Field, InputDirective, FileUpload, ListState, PageHeader, Panel, StatusBadge, Steps],
  template: `
    <app-page-header heading="Company profile" [intro]="intro()" />
    <app-list-state [loading]="loading()" [error]="loadError()" (retry)="load()" />
    @if (company(); as c) {
      @if (saved()) { <div class="notice good" role="status">{{ saved() }}</div> }
      @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }

      @if (canEditAll()) {
        <div role="status" class="notice" [class.warn]="needsReply()">
          <strong>{{ status().title }}</strong> {{ needsReply() ? c.reviewHistory.at(-1)?.comment : status().text }}
        </div>
        <app-panel heading="Review progress"><app-steps label="Review progress" [steps]="['Email confirmed', 'Office review', 'Approved']" [current]="1" /></app-panel>
        <app-panel heading="Company details">
          <form class="stack" style="gap: 18px" [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <div class="two">
              <app-field label="Company name" [messages]="{ required: 'Enter the company name.' }"><input appInput formControlName="name" /></app-field>
              <app-field label="Website"><input appInput type="url" formControlName="website" /></app-field>
            </div>
            <div class="two">
              <app-field label="Number type">
                <select appInput formControlName="registrationType"><option>SECP</option><option>NTN</option></select>
              </app-field>
              <app-field [label]="form.controls.registrationType.value + ' number'"
                [messages]="{ required: 'Enter the ' + form.controls.registrationType.value + ' number.' }">
                <input appInput formControlName="registrationNo" />
              </app-field>
            </div>
            <div class="stack" style="gap: 6px">
              <p><strong>Registration document</strong></p>
              <div class="row" style="gap: 16px">
                @if (c.documentFile) { <button class="link" type="button" (click)="open(c)">Open current PDF</button> }
                <app-file-upload [compact]="true" label="Replace the registration document" formControlName="document" />
              </div>
            </div>
            @if (needsReply()) {
              <app-field label="Message to the Internship Office (optional)"><textarea appInput rows="3" maxlength="1000" formControlName="reply"></textarea></app-field>
            }
            <div class="row"><button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : needsReply() ? 'Send for review' : 'Save changes' }}</button></div>
          </form>
        </app-panel>
      } @else {
        @if (c.status !== 'Approved') {
          <div role="status" class="notice bad"><strong>{{ status().title }}</strong> {{ status().text }}
            @if (c.reviewHistory.at(-1)?.comment; as comment) { <div>{{ comment }}</div> }</div>
        }
        <div class="with-side">
          <app-panel heading="Company details">
            <app-status-badge panelAction [status]="c.status" />
            <div class="stack">
              <dl class="facts">
                <div><dt>Company name</dt><dd>{{ c.name }}</dd></div>
                <div><dt>{{ c.registrationType }} number</dt><dd>{{ c.registrationNo }}</dd></div>
                <div><dt>Registration document</dt><dd>@if (c.documentFile) { <button class="link" type="button" (click)="open(c)">Open PDF</button> } @else { None }</dd></div>
                @if (c.status !== 'Approved') { <div><dt>Website</dt><dd>{{ c.website || 'Not given' }}</dd></div> }
              </dl>
              @if (c.status === 'Approved') {
                <form class="stack" [formGroup]="form" (ngSubmit)="submit()" novalidate>
                  <app-field label="Website"><input appInput type="url" formControlName="website" /></app-field>
                  <div class="row"><button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save website' }}</button></div>
                </form>
              }
            </div>
          </app-panel>
          <app-panel heading="Need another change?">
            <p class="muted">Company name and registration details are locked after {{ c.status === 'Approved' ? 'approval' : 'this decision' }}. Contact the Internship Office to correct them.</p>
          </app-panel>
        </div>
      }

      <app-panel heading="Your details">
        <dl class="facts">
          <div><dt>Full name</dt><dd>{{ c.contact?.name }}</dd></div>
          <div><dt>Job title</dt><dd>{{ c.contact?.designation }}</dd></div>
          <div><dt>Phone number</dt><dd>{{ c.contact?.phone }}</dd></div>
          <div><dt>Work email</dt><dd>{{ c.contact?.email }}</dd></div>
        </dl>
      </app-panel>
    }
  `,
  providers: [DatePipe]
})
export class CompanyProfile implements OnInit {
  private readonly companies = inject(CompanyService);
  private readonly files = inject(FileService);
  private readonly datePipe = inject(DatePipe);
  protected readonly company = signal<Company | null>(null);
  protected readonly loading = signal(false);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly saved = signal('');
  protected readonly error = signal('');
  protected readonly status = computed(() => companyStatusText[this.company()!.status]);
  protected readonly needsReply = computed(() => this.company()?.status === 'More info needed');
  protected readonly canEditAll = computed(() => ['Pending review', 'More info needed'].includes(this.company()?.status ?? ''));
  protected readonly intro = computed(() => {
    const company = this.company();
    if (!company) return '';
    if (company.status !== 'Approved') return this.canEditAll() ? 'You can post vacancies once your company is approved.' : '';
    return `Approved by the Internship Office on ${this.datePipe.transform(company.reviewHistory.at(-1)?.at, 'd MMMM y')}`;
  });
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', Validators.required],
    registrationType: 'SECP' as 'SECP' | 'NTN',
    registrationNo: ['', Validators.required],
    website: '',
    reply: '',
    document: new FormControl<File | null>(null)
  });

  ngOnInit(): void { this.load(); }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.companies.list().subscribe({
      next: ([company]) => { this.loading.set(false); this.show(company); },
      error: (error: ApiError) => { this.loading.set(false); this.loadError.set(error.message); }
    });
  }

  private show(company: Company): void {
    this.company.set(company);
    const { name, registrationType, registrationNo, website = '' } = company;
    this.form.reset({ name, registrationType, registrationNo, website, reply: '', document: null });
  }

  protected submit(): void {
    const company = this.company();
    this.form.markAllAsTouched();
    if (!company || this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.saved.set('');
    this.error.set('');
    const values = this.form.getRawValue();
    this.companies.update(company._id, toFormData({ ...values, website: fullAddress(values.website) })).subscribe({
      next: (updated) => {
        this.saving.set(false);
        this.saved.set(company.status === 'More info needed' ? 'Your profile was sent for review.' : 'Your changes were saved.');
        this.show(updated);
      },
      error: (error: ApiError) => {
        this.saving.set(false);
        this.error.set(error.message);
        showServerErrors(this.form, error);
      }
    });
  }

  protected open(company: Company): void {
    this.files.open(company.documentFile!, `${company.name}.pdf`).subscribe({
      error: (error: ApiError) => this.error.set(error.message)
    });
  }
}
