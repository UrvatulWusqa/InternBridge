import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiError } from '../core/api.service';
import { CompanyService } from '../core/company.service';
import { FileService } from '../core/file.service';
import { Company } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { Field, InputDirective } from '../shared/field';
import { FileUpload } from '../shared/file-upload';
import { fullAddress, showServerErrors, toFormData } from '../shared/form-errors';
import { ListState } from '../shared/list-state';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { RequestNotice, requestedItems } from '../shared/request-notice';
import { StatusBadge } from '../shared/status-badge';
import { Steps } from '../shared/steps';
import { companyStatusText } from './company-status-text';
import { RequestReply } from './request-reply';

@Component({
  imports: [ReactiveFormsModule, Field, InputDirective, FileUpload, ListState, PageHeader, Panel, RequestNotice, RequestReply, StatusBadge, Steps],
  template: `
    <app-page-header heading="Company profile" [intro]="intro()" />
    <app-list-state [loading]="loading()" [error]="loadError()" (retry)="load()" />
    @if (company(); as c) {
      @if (saved()) { <div class="notice good" role="status">{{ saved() }}</div> }
      @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }

      @if (needsReply()) { <app-request-notice [company]="c" /> }
      @else if (inReview()) { <div role="status" class="notice"><strong>{{ status().title }}</strong> {{ status().text }}</div> }
      @if (inReview()) {
        <app-panel heading="Review progress"><app-steps label="Review progress" [steps]="['Email confirmed', 'Office review', 'Approved']" [current]="1" /></app-panel>
      }
      @if (asked()) { <app-request-reply [company]="c" (sent)="answered($event)" /> }

      @if (canEditAll()) {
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
        @if (c.status !== 'Approved' && !inReview()) {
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
            <p class="muted">@if (inReview()) { These details are locked during the review. The Internship Office will ask you if something else has to change. }
              @else { Company name and registration details are locked after {{ c.status === 'Approved' ? 'approval' : 'this decision' }}. Contact the Internship Office to correct them. }</p>
          </app-panel>
        </div>
      }

      <app-panel heading="Your details">
        @if (locked()) {
          <dl class="facts"><div><dt>Full name</dt><dd>{{ c.contact?.name }}</dd></div><div><dt>Job title</dt><dd>{{ c.contact?.designation }}</dd></div><div><dt>Phone number</dt><dd>{{ c.contact?.phone }}</dd></div></dl>
        } @else {
        <form class="stack" style="gap: 18px" [formGroup]="details" (ngSubmit)="saveDetails()" novalidate>
          @if (detailsError()) { <div class="notice bad" role="alert">{{ detailsError() }}</div> }
          @if (detailsSaved()) { <div class="notice good" role="status">Your details were saved.</div> }
          <div class="two">
            <app-field label="Full name" [messages]="{ required: 'Enter your name.' }"><input appInput formControlName="name" autocomplete="name" /></app-field>
            <app-field label="Job title" [messages]="{ required: 'Enter your job title.' }"><input appInput formControlName="designation" /></app-field>
            <app-field label="Phone number" [messages]="{ required: 'Enter your phone number.' }"><input appInput type="tel" formControlName="phone" autocomplete="tel" /></app-field>
          </div>
          <div class="row"><button class="btn btn-outline" type="submit" [disabled]="savingDetails()">{{ savingDetails() ? 'Saving…' : 'Save your details' }}</button></div>
        </form>
        }
      </app-panel>
    }
  `,
  providers: [DatePipe]
})
export class CompanyProfile implements OnInit {
  private readonly companies = inject(CompanyService);
  private readonly files = inject(FileService);
  private readonly placements = inject(PlacementService);
  private readonly datePipe = inject(DatePipe);
  protected readonly company = signal<Company | null>(null);
  protected readonly loading = signal(false);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly saved = signal('');
  protected readonly error = signal('');
  protected readonly status = computed(() => companyStatusText[this.company()!.status]);
  protected readonly needsReply = computed(() => this.company()?.status === 'More info needed');
  protected readonly inReview = computed(() => ['Pending review', 'More info needed'].includes(this.company()?.status ?? ''));
  /** After a request with items, the details change only through the answers to it. The API checks this too. */
  protected readonly locked = computed(() => this.inReview() && this.company()!.reviewHistory.some((entry) => entry.items?.length));
  protected readonly asked = computed(() => requestedItems(this.company()).length > 0);
  protected readonly canEditAll = computed(() => this.inReview() && !this.locked());
  protected readonly intro = computed(() => {
    const company = this.company();
    if (!company) return '';
    if (company.status !== 'Approved') return this.inReview() ? 'You can post vacancies once your company is approved.' : '';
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

  protected readonly savingDetails = signal(false);
  protected readonly detailsSaved = signal(false);
  protected readonly detailsError = signal('');
  protected readonly details = inject(NonNullableFormBuilder).group({
    name: ['', Validators.required], designation: ['', Validators.required], phone: ['', Validators.required]
  });

  ngOnInit(): void { this.load(); }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.companies.list().subscribe({
      next: ([company]) => {
        this.loading.set(false);
        this.show(company);
        const { name = '', designation = '', phone = '' } = company.contact ?? {};
        this.details.reset({ name, designation, phone });
      },
      error: (error: ApiError) => { this.loading.set(false); this.loadError.set(error.message); }
    });
  }

  protected answered(company: Company): void {
    this.show(company);
    const { name = '', designation = '', phone = '' } = company.contact ?? {};
    this.details.reset({ name, designation, phone });
    this.error.set('');
    this.saved.set('Your answer was sent for review.');
    window.scrollTo({ top: 0 });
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

  protected saveDetails(): void {
    this.details.markAllAsTouched();
    if (this.details.invalid || this.savingDetails()) return;
    this.savingDetails.set(true);
    this.detailsSaved.set(false);
    this.detailsError.set('');
    this.placements.saveRecruiter(this.details.getRawValue()).subscribe({
      next: () => { this.savingDetails.set(false); this.detailsSaved.set(true); },
      error: (error: ApiError) => {
        this.savingDetails.set(false);
        this.detailsError.set(error.message);
        showServerErrors(this.details, error);
      }
    });
  }

  protected open(company: Company): void {
    this.files.open(company.documentFile!, `${company.name}.pdf`).subscribe({
      error: (error: ApiError) => this.error.set(error.message)
    });
  }
}
