import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ApiError } from '../core/api.service';
import { CompanyService } from '../core/company.service';
import { FileService } from '../core/file.service';
import { Company } from '../core/models';
import { FileUpload } from '../shared/file-upload';
import { errorText, showServerErrors, toFormData } from '../shared/form-errors';
import { ListState } from '../shared/list-state';
import { ReviewHistory } from '../shared/review-history';
import { StatusBadge } from '../shared/status-badge';
import { companyStatusText } from './company-status-text';

@Component({
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, FileUpload, ListState,
    ReviewHistory, StatusBadge],
  template: `
    <h1>Company profile</h1>
    <app-list-state [loading]="loading()" [error]="loadError()" (retry)="load()" />
    @if (company(); as c) {
      <p class="page-intro"><app-status-badge [status]="c.status" /> {{ statusText[c.status] }}</p>
      @if (c.status === 'More info needed') {
        <div class="notice warn">Message from the Internship Office: {{ c.reviewHistory.at(-1)?.comment }}</div>
      }
      @if (saved()) { <div class="notice good" role="status">{{ saved() }}</div> }
      @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }

      <section class="panel">
        <h2>Details</h2>
        @if (c.status === 'Approved') { <p class="muted">The Internship Office checked these details, so only the website can change.</p> }
        <form class="form" [formGroup]="form" (ngSubmit)="submit()">
          <mat-form-field>
            <mat-label>Company name</mat-label>
            <input matInput formControlName="name" />
            <mat-error>{{ errorText(form.controls.name) }}</mat-error>
          </mat-form-field>
          <div class="form-row">
            <mat-form-field>
              <mat-label>Number type</mat-label>
              <mat-select formControlName="registrationType">
                <mat-option value="SECP">SECP</mat-option>
                <mat-option value="NTN">NTN</mat-option>
              </mat-select>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Registration number</mat-label>
              <input matInput formControlName="registrationNo" />
              <mat-error>{{ errorText(form.controls.registrationNo) }}</mat-error>
            </mat-form-field>
          </div>
          <mat-form-field>
            <mat-label>Website (optional)</mat-label>
            <input matInput type="url" formControlName="website" placeholder="https://" />
            <mat-error>{{ errorText(form.controls.website) }}</mat-error>
          </mat-form-field>
          <div class="actions">
            @if (c.documentFile) {
              <button mat-button type="button" (click)="download(c)">Download current document</button>
            }
            @if (canEditAll()) {
              <app-file-upload formControlName="document" label="Replace document" hint="PDF" />
            }
          </div>
          @if (c.status === 'More info needed') {
            <mat-form-field>
              <mat-label>Reply to the Internship Office (optional)</mat-label>
              <textarea matInput rows="3" maxlength="1000" formControlName="reply"></textarea>
            </mat-form-field>
          }
          @if (form.enabled) {
            <div class="actions">
              <button mat-flat-button type="submit" [disabled]="saving()">
                {{ saving() ? 'Saving…' : c.status === 'More info needed' ? 'Send for review' : 'Save changes' }}
              </button>
            </div>
          }
        </form>
      </section>
      <section class="panel">
        <h2>History</h2>
        <app-review-history [entries]="c.reviewHistory" />
      </section>
    }
  `
})
export class CompanyProfile implements OnInit {
  private readonly companies = inject(CompanyService);
  private readonly files = inject(FileService);
  protected readonly errorText = errorText;
  protected readonly statusText = companyStatusText;
  protected readonly company = signal<Company | null>(null);
  protected readonly loading = signal(false);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly saved = signal('');
  protected readonly error = signal('');
  protected readonly canEditAll = computed(() => ['Pending review', 'More info needed'].includes(this.company()?.status ?? ''));
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', Validators.required],
    registrationType: ['', Validators.required],
    registrationNo: ['', Validators.required],
    website: [''],
    reply: [''],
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
    this.form.enable();
    if (company.status === 'Approved') {
      for (const field of ['name', 'registrationType', 'registrationNo'] as const) this.form.controls[field].disable();
    } else if (!this.canEditAll()) {
      this.form.disable();
    }
  }

  protected submit(): void {
    const company = this.company();
    this.form.markAllAsTouched();
    if (!company || this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.saved.set('');
    this.error.set('');
    this.companies.update(company._id, toFormData(this.form.getRawValue())).subscribe({
      next: (updated) => {
        this.saving.set(false);
        this.saved.set(company.status === 'More info needed' ? 'Your company was sent back for review.' : 'Your changes were saved.');
        this.show(updated);
      },
      error: (error: ApiError) => {
        this.saving.set(false);
        this.error.set(error.message);
        showServerErrors(this.form, error);
      }
    });
  }

  protected download(company: Company): void {
    this.files.download(company.documentFile!, `${company.name}.pdf`).subscribe({
      error: (error: ApiError) => this.error.set(error.message)
    });
  }
}
