import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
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
import { itemTitle } from '../shared/request-notice';
import { RejectChoice, RejectDialog } from './reject-dialog';
import { RequestPicker } from './request-picker';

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
  imports: [DatePipe, ReactiveFormsModule, Field, InputDirective, ListState, PageHeader, Panel, RequestPicker, ReviewHistory, StatusBadge],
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
          @if (answer(); as a) {
            <app-panel heading="Answer to your request" [flush]="true">
              <table class="table">
                <thead><tr><th style="width: 36%">You asked for</th><th style="width: 26%">Before</th><th>Answer</th></tr></thead>
                <tbody>
                  @for (item of a.items; track item.key) {
                    <tr>
                      <th scope="row">{{ title(item) }}@if (item.note) { <div class="sub">{{ item.note }}</div> }</th>
                      <td data-label="Before">@if (item.oldFile) { <button class="link" type="button" (click)="open(item.oldFile, c.name + ', earlier')">Open earlier PDF</button> } @else { {{ item.old }} }</td>
                      <td data-label="Answer">@if (item.file) { <button class="link" type="button" [attr.aria-label]="'Open ' + title(item)" (click)="open(item.file, title(item))">Open PDF</button> }
                        @else { <span class="text">{{ item.answer }}</span> @if (item.answer === item.old) { <div class="sub">Not changed</div> } }</td>
                    </tr>
                  }
                </tbody>
              </table>
              @if (a.comment) { <p class="text" style="padding: 16px"><strong>Message:</strong> {{ a.comment }}</p> }
            </app-panel>
          }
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
                <div class="row between"><p>Registration document</p><button class="link" type="button" (click)="open(c.documentFile, c.name)">Open PDF</button></div>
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
                @if (form.controls.status.value === 'More info needed') { <app-request-picker /> }
                @else {
                  <app-field label="Message to the company" [hint]="messageHint()">
                    <textarea appInput rows="3" maxlength="1000" formControlName="comment"></textarea>
                  </app-field>
                }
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
              @for (check of checks; track check) {
                <label class="choice"><input type="checkbox" [checked]="ticked().includes(check)" (change)="tick(check)" />{{ check }}</label>
              }
              <p class="small" style="margin-top: 8px">Saved when you approve. A check without a tick is kept as "Not done".</p>
            </app-panel>
          }
          @if (c.status === 'Approved' || c.status === 'Suspended') {
            <app-panel heading="Checks before approval">
              <div class="checks">
                @for (check of savedChecks(); track check.label) {
                  <div>{{ check.label }} <app-status-badge [status]="check.done ? 'Done' : 'Not done'" [tone]="check.done ? 'good' : 'warn'" /></div>
                } @empty { <p class="muted">No checks were saved for this approval.</p> }
              </div>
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
    if (status === 'Pending review') return 'Required if you reject.';
    return status === 'Approved' ? 'Required if you suspend the company.' : 'Optional.';
  });
  private readonly picker = viewChild(RequestPicker);
  protected readonly title = itemTitle;
  /** What the company sent last, while the officer still has to decide about it. */
  protected readonly answer = computed(() => {
    const entry = this.company()?.status === 'Pending review' ? this.company()!.reviewHistory.at(-1) : undefined;
    return entry?.items?.length ? entry : null;
  });
  protected readonly scheme = /^https?:\/\//;
  /** The same list as COMPANY_CHECKS in the API, which refuses any other text. */
  protected readonly checks = ['Number found in the official register', 'Document matches the company name',
    'Called a number not taken from this form', 'Website is real and active'];
  protected readonly ticked = signal<string[]>([]);
  protected readonly savedChecks = computed(() => this.company()?.reviewHistory.find((entry) => entry.checks?.length)?.checks ?? []);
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

  protected tick(check: string): void {
    this.ticked.update((list) => (list.includes(check) ? list.filter((other) => other !== check) : [...list, check]));
  }

  protected save(company: Company): void {
    this.form.markAllAsTouched();
    const { status, comment } = this.form.getRawValue();
    if (!status || this.saving()) return;
    if (status === 'More info needed') {
      if (this.picker()?.read()) this.send(status);
      return;
    }
    if (status !== 'Approved' && !comment.trim()) {
      this.form.controls.comment.setErrors({ server: 'Tell the company why.' });
      return;
    }
    if (status !== 'Rejected') return this.send(status);

    // Rejection is permanent, so it needs a separate confirmation.
    this.dialog.open<RejectDialog, unknown, RejectChoice>(RejectDialog, { data: { name: company.name }, maxWidth: 600 })
      .afterClosed().subscribe((choice) => {
        if (choice === 'reject') this.send('Rejected', true);
        if (choice === 'more-info') this.form.reset({ status: 'More info needed', comment: '' }); // The officer now picks what is needed.
      });
  }

  private send(status: CompanyStatus, confirmPermanent = false): void {
    this.saving.set(true);
    this.message.set('');
    this.error.set('');
    const asking = status === 'More info needed';
    const body = asking ? { status, comment: '', items: this.picker()!.read()! } : { status, comment: this.form.getRawValue().comment.trim(), checks: this.ticked(), confirmPermanent };
    this.companies.review(this.id(), body).subscribe({
      next: (company) => {
        this.saving.set(false);
        this.company.set(company);
        this.form.reset();
        this.ticked.set([]);
        this.message.set(`Status changed to "${company.status}". ` +
          (company.emailSent ? 'The company was told by email.' : 'The email to the company could not be sent.'));
      },
      error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); this.picker()?.showErrors(error); }
    });
  }

  protected open(file: string, name: string): void {
    this.files.open(file, `${name}.pdf`).subscribe({
      error: (error: ApiError) => this.error.set(error.message)
    });
  }
}
