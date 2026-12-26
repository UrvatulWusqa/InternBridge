import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { ApiError } from '../core/api.service';
import { CompanyService } from '../core/company.service';
import { Company, CompanyStatus } from '../core/models';
import { ListState } from '../shared/list-state';
import { StatusBadge } from '../shared/status-badge';

@Component({
  imports: [DatePipe, RouterLink, MatFormFieldModule, MatSelectModule, ListState, StatusBadge],
  template: `
    <h1>Companies</h1>
    <p class="page-intro">Open a company to check its details and decide.</p>
    <section class="panel">
      <mat-form-field>
        <mat-label>Status</mat-label>
        <mat-select [value]="filter()" (valueChange)="filter.set($event)">
          <mat-option value="">All</mat-option>
          @for (status of statuses; track status) { <mat-option [value]="status">{{ status }}</mat-option> }
        </mat-select>
      </mat-form-field>
      <app-list-state [loading]="loading()" [error]="error()" [empty]="!shown().length" emptyText="No companies with this status." (retry)="load()" />
      @if (shown().length) {
        <div class="table-wrap">
          <table>
            <thead><tr><th>Company</th><th>Number</th><th>Contact</th><th>Signed up</th><th>Status</th></tr></thead>
            <tbody>
              @for (c of shown(); track c._id) {
                <tr>
                  <td><a [routerLink]="['/officer/companies', c._id]">{{ c.name }}</a></td>
                  <td>{{ c.registrationType }} {{ c.registrationNo }}</td>
                  <td>{{ c.contact?.name }}@if (c.contact?.freeEmail) { <br /><span style="color: var(--warn)">Free email address</span> }</td>
                  <td>{{ c.createdAt | date: 'd MMM y' }}</td>
                  <td><app-status-badge [status]="c.status" /></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `
})
export class CompanyList implements OnInit {
  private readonly companyService = inject(CompanyService);
  protected readonly statuses: CompanyStatus[] =
    ['Pending review', 'More info needed', 'Approved', 'Suspended', 'Rejected', 'Email unverified'];
  protected readonly filter = signal<CompanyStatus | ''>('');
  protected readonly companies = signal<Company[]>([]);
  protected readonly shown = computed(() => this.companies().filter((c) => !this.filter() || c.status === this.filter()));
  protected readonly loading = signal(false);
  protected readonly error = signal('');

  ngOnInit(): void { this.load(); }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');
    this.companyService.list().subscribe({
      next: (companies) => { this.loading.set(false); this.companies.set(companies); },
      error: (error: ApiError) => { this.loading.set(false); this.error.set(error.message); }
    });
  }
}
