import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { ApiError } from '../core/api.service';
import { CompanyService } from '../core/company.service';
import { FileService } from '../core/file.service';
import { Company, CompanyStatus } from '../core/models';
import { Field, InputDirective } from '../shared/field';
import { ListState } from '../shared/list-state';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { ReviewHistory } from '../shared/review-history';
import { StatusBadge } from '../shared/status-badge';
import { RejectChoice, RejectDialog } from './reject-dialog';

/** The decisions that the API allows an officer to make from each status. */
const decisions: Partial<Record<CompanyStatus, { status: CompanyStatus; label: string }[]>> = {
  'Pending review': [
    { status: 'Approved', label: 'Approve' },
    { status: 'More info needed', label: 'Ask for more information' },
    { status: 'Rejected', label: 'Reject permanently' }
  ],
  Approved: [{ status: 'Suspended', label: 'Suspend' }],
  Suspended: [{ status: 'Approved', label: 'Approve again' }]
};

@Component({
  imports: [DatePipe, ReactiveFormsModule, Field, InputDirective, ListState, PageHeader, Panel, ReviewHistory, StatusBadge],
  template: `
    <app-list-state [loading]="loading()" [error]="loadError()" (retry)="load()" />
    @if (company(); as c) {
      <app-page-header [heading]="c.name" [intro]="'Registered on ' + (c.createdAt | date: 'd MMMM y')" backLink="/officer/companies" backText="Companies">
        <app-status-badge [status]="c.status" />
      </app-page-header>
      @if (message()) { <div class="notice good" role="status">{{ message() }}</div> }
      @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
      @if (c.contact?.freeEmail) {
        <div role="status" class="notice warn"><strong>Check this email.</strong> The recruiter used a personal address, {{ c.contact?.email }}. Some small companies do, so confirm it another way.</div>
      }
      <div class="with-side" style="--side: 300px">
        <div class="stack-wide">
          <app-panel heading="Company details">
            <div class="stack">
              <dl class="facts">
                <div><dt>{{ c.registrationType }} number</dt><dd>{{ c.registrationNo }}</dd></div>
                <div><dt>Website</dt><dd>@if (c.website) { <a [href]="c.website" target="_blank" rel="noopener noreferrer">{{ c.website.replace(scheme, '') }}</a> } @else { Not given }</dd></div>
                <div><dt>Contact</dt><dd>{{ c.contact?.name }}, {{ c.contact?.designation }}</dd></div>
                <div><dt>Phone</dt><dd>{{ c.contact?.phone }}</dd></div>
                <div><dt>Email</dt><dd>{{ c.contact?.email }}</dd></div>
              </dl>
              @if (c.documentFile) {
                <div class="row between"><p>Registration document</p><button class="link" type="button" (click)="open(c)">Open PDF</button></div>
              }
            </div>
          </app-panel>
          @if (choices().length) {
            <app-panel heading="Your decision">
              <form class="stack" [formGroup]="form" (ngSubmit)="save(c)" novalidate>
                <div role="radiogroup" aria-label="Your decision">
                  @for (choice of choices(); track choice.status) {
                    <label class="choice"><input type="radio" formControlName="status" [value]="choice.status" />{{ choice.label }}</label>
                  }
                  @if (form.controls.status.touched && form.controls.status.invalid) { <div class="failed">Choose a decision.</div> }
                </div>
                <app-field label="Message to the company" [hint]="messageHint()">
                  <textarea appInput rows="3" maxlength="1000" formControlName="comment"></textarea>
                </app-field>
                @if (c.status === 'Pending review') {
                  <p class="small">A rejected company cannot register again. For a mistake they can fix, ask for more information.</p>
                }
                <div class="row"><button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save decision' }}</button></div>
              </form>
            </app-panel>
          }
        </div>
        <div class="stack-wide">
          @if (c.status === 'Pending review') {
            <app-panel heading="Before you approve">
              <!-- A reminder only: the ticks are not saved. -->
              @for (check of checks; track check) { <label class="choice"><input type="checkbox" />{{ check }}</label> }
            </app-panel>
          }
          <app-panel heading="History"><app-review-history [entries]="c.reviewHistory" /></app-panel>
        </div>
      </div>
    }
  `,
  styles: `.failed { color: var(--error); font-size: 15px; }`
})
export class CompanyReview implements OnInit {
  private readonly companies = inject(CompanyService);
  private readonly files = inject(FileService);
  private readonly dialog = inject(MatDialog);
  /** Filled from the address: /officer/companies/:id */
  readonly id = input.required<string>();
  protected readonly company = signal<Company | null>(null);
  protected readonly choices = computed(() => decisions[this.company()?.status ?? 'Rejected'] ?? []);
  protected readonly messageHint = computed(() => {
    const status = this.company()?.status;
    if (status === 'Pending review') return 'Required if you ask for more information or reject.';
    return status === 'Approved' ? 'Required if you suspend the company.' : 'Optional.';
  });
  protected readonly scheme = /^https?:\/\//;
  protected readonly checks = ['Number found in the official register', 'Document matches the company name',
    'Called a number not taken from this form', 'Website is real and active'];
  protected readonly form = inject(NonNullableFormBuilder).group({
    status: ['' as CompanyStatus | '', Validators.required],
    comment: ''
  });
  protected readonly loading = signal(false);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly message = signal('');
  protected readonly error = signal('');

  ngOnInit(): void { this.load(); }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.companies.get(this.id()).subscribe({
      next: (company) => { this.loading.set(false); this.company.set(company); },
      error: (error: ApiError) => { this.loading.set(false); this.loadError.set(error.message); }
    });
  }

  protected save(company: Company): void {
    this.form.markAllAsTouched();
    const { status, comment } = this.form.getRawValue();
    if (!status || this.saving()) return;
    if (status !== 'Approved' && !comment.trim()) {
      this.form.controls.comment.setErrors({ server: 'Tell the company why.' });
      return;
    }
    if (status !== 'Rejected') return this.send(status);

    // Rejection is permanent, so it needs a separate confirmation.
    this.dialog.open<RejectDialog, unknown, RejectChoice>(RejectDialog, { data: { name: company.name }, maxWidth: 600 })
      .afterClosed().subscribe((choice) => {
        if (choice === 'reject') this.send('Rejected', true);
        if (choice === 'more-info') this.send('More info needed');
      });
  }

  private send(status: CompanyStatus, confirmPermanent = false): void {
    this.saving.set(true);
    this.message.set('');
    this.error.set('');
    this.companies.review(this.id(), { status, comment: this.form.getRawValue().comment.trim(), confirmPermanent }).subscribe({
      next: (company) => {
        this.saving.set(false);
        this.company.set(company);
        this.form.reset();
        this.message.set(`Status changed to "${company.status}". ` +
          (company.emailSent ? 'The company was told by email.' : 'The email to the company could not be sent.'));
      },
      error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); }
    });
  }

  protected open(company: Company): void {
    this.files.open(company.documentFile!, `${company.name}.pdf`).subscribe({
      error: (error: ApiError) => this.error.set(error.message)
    });
  }
}
