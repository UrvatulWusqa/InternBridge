import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ApiError } from '../core/api.service';
import { CompanyService } from '../core/company.service';
import { FileService } from '../core/file.service';
import { Company, CompanyStatus } from '../core/models';
import { errorText } from '../shared/form-errors';
import { ListState } from '../shared/list-state';
import { ReviewHistory } from '../shared/review-history';
import { StatusBadge } from '../shared/status-badge';
import { RejectChoice, RejectDialog } from './reject-dialog';

@Component({
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule, ListState, ReviewHistory, StatusBadge],
  template: `
    <p><a routerLink="/officer/companies">All companies</a></p>
    <app-list-state [loading]="loading()" [error]="loadError()" (retry)="load()" />
    @if (company(); as c) {
      <h1>{{ c.name }}</h1>
      <p class="page-intro"><app-status-badge [status]="c.status" /></p>
      @if (message()) { <div class="notice good" role="status">{{ message() }}</div> }
      @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
      @if (c.contact?.freeEmail) {
        <div class="notice warn">The recruiter uses a free email address ({{ c.contact?.email }}). Check that this person really works for the company.</div>
      }

      <section class="panel">
        <h2>Details</h2>
        <dl class="details">
          <dt>Registration number</dt><dd>{{ c.registrationType }} {{ c.registrationNo }}</dd>
          <dt>Website</dt><dd>@if (c.website) { <a [href]="c.website" target="_blank" rel="noopener noreferrer">{{ c.website }}</a> } @else { Not given }</dd>
          <dt>Contact</dt><dd>{{ c.contact?.name }}, {{ c.contact?.designation }}</dd>
          <dt>Email</dt><dd>{{ c.contact?.email }}</dd>
          <dt>Phone</dt><dd>{{ c.contact?.phone }}</dd>
          <dt>Document</dt><dd>@if (c.documentFile) { <button mat-stroked-button type="button" (click)="download(c)">Download PDF</button> } @else { None }</dd>
        </dl>
      </section>

      @if (c.status === 'Pending review' || c.status === 'Approved' || c.status === 'Suspended') {
        <section class="panel">
          <h2>Decision</h2>
          <mat-form-field style="width: 100%">
            <mat-label>Comment for the company</mat-label>
            <textarea matInput rows="3" maxlength="1000" [formControl]="comment"></textarea>
            <mat-hint>Needed for every decision except approval</mat-hint>
            <mat-error>{{ errorText(comment) }}</mat-error>
          </mat-form-field>
          <div class="actions">
            @if (c.status === 'Pending review') {
              <button mat-flat-button type="button" [disabled]="saving()" (click)="decide('Approved')">Approve</button>
              <button mat-stroked-button type="button" [disabled]="saving()" (click)="decide('More info needed')">Ask for more info</button>
              <button mat-button type="button" [disabled]="saving()" (click)="reject(c)">Reject</button>
            } @else if (c.status === 'Approved') {
              <button mat-stroked-button type="button" [disabled]="saving()" (click)="decide('Suspended')">Suspend</button>
            } @else {
              <button mat-flat-button type="button" [disabled]="saving()" (click)="decide('Approved')">Approve again</button>
            }
          </div>
        </section>
      }

      <section class="panel">
        <h2>History</h2>
        <app-review-history [entries]="c.reviewHistory" />
      </section>
    }
  `
})
export class CompanyReview implements OnInit {
  private readonly companies = inject(CompanyService);
  private readonly files = inject(FileService);
  private readonly dialog = inject(MatDialog);
  /** Filled from the address: /officer/companies/:id */
  readonly id = input.required<string>();
  protected readonly errorText = errorText;
  protected readonly comment = new FormControl('', { nonNullable: true });
  protected readonly company = signal<Company | null>(null);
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

  protected reject(company: Company): void {
    if (!this.hasReason()) return;
    this.dialog.open<RejectDialog, unknown, RejectChoice>(RejectDialog, { data: { name: company.name }, maxWidth: 520 })
      .afterClosed().subscribe((choice) => {
        if (choice === 'reject') this.decide('Rejected', true);
        if (choice === 'more-info') this.decide('More info needed');
      });
  }

  protected decide(status: CompanyStatus, confirmPermanent = false): void {
    if (status !== 'Approved' && !this.hasReason()) return;
    this.saving.set(true);
    this.message.set('');
    this.error.set('');
    this.companies.review(this.id(), { status, comment: this.comment.value.trim(), confirmPermanent }).subscribe({
      next: (company) => {
        this.saving.set(false);
        this.company.set(company);
        this.comment.reset();
        this.message.set(`Status changed to "${company.status}". ` +
          (company.emailSent ? 'The company was told by email.' : 'The email to the company could not be sent.'));
      },
      error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); }
    });
  }

  private hasReason(): boolean {
    if (this.comment.value.trim()) return true;
    this.comment.setErrors({ server: 'Please give a reason' });
    this.comment.markAsTouched();
    return false;
  }

  protected download(company: Company): void {
    this.files.download(company.documentFile!, `${company.name}.pdf`).subscribe({
      error: (error: ApiError) => this.error.set(error.message)
    });
  }
}
