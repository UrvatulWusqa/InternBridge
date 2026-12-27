import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { CompanyService } from '../core/company.service';
import { Company, CompanyStatus } from '../core/models';
import { Field, InputDirective } from '../shared/field';
import { ListState } from '../shared/list-state';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { StatusBadge } from '../shared/status-badge';

@Component({
  imports: [DatePipe, RouterLink, Field, InputDirective, ListState, PageHeader, Panel, StatusBadge],
  template: `
    <app-page-header heading="Companies" />
    <app-panel>
      <div class="filters">
        <app-field label="Search"><input appInput #box type="search" (input)="search.set(box.value)" /></app-field>
        <app-field label="Status">
          <select appInput #choice (change)="status.set(choice.value)">
            <option value="">All</option>
            @for (s of statuses; track s) { <option>{{ s }}</option> }
          </select>
        </app-field>
      </div>
    </app-panel>
    <app-panel [flush]="true">
      <app-list-state [loading]="loading()" [error]="error()" [empty]="!shown().length"
        [emptyText]="companies().length ? 'No company matches these filters.' : 'No company has signed up yet.'" (retry)="load()" />
      @if (shown().length) {
        <table class="table">
          <thead><tr><th style="width: 28%">Company</th><th style="width: 20%">Number</th><th style="width: 18%">Registered</th><th style="width: 20%">Status</th>
            <th><span class="hidden">Action</span></th></tr></thead>
          <tbody>
            @for (c of shown(); track c._id) {
              <tr>
                <th scope="row"><div>{{ c.name }}</div><div class="sub">{{ c.contact?.freeEmail ? 'Personal email used' : c.website?.replace(scheme, '') }}</div></th>
                <td data-label="Number">{{ c.registrationType }} {{ c.registrationNo }}</td>
                <td data-label="Registered">{{ c.createdAt | date: 'd MMM y' }}</td>
                <td data-label="Status"><app-status-badge [status]="c.status" /></td>
                <td><a class="link" [routerLink]="['/officer/companies', c._id]" [attr.aria-label]="action(c) + ' ' + c.name">{{ action(c) }}</a></td>
              </tr>
            }
          </tbody>
        </table>
      }
    </app-panel>
  `,
  styles: `
    .filters { display: grid; grid-template-columns: 2fr 1fr; gap: 16px; }
    .hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    @media (max-width: 767px) { .filters { grid-template-columns: minmax(0, 1fr); } }
  `
})
export class CompanyList implements OnInit {
  private readonly companyService = inject(CompanyService);
  protected readonly scheme = /^https?:\/\/(www\.)?/;
  protected readonly statuses: CompanyStatus[] =
    ['Pending review', 'Approved', 'More info needed', 'Suspended', 'Rejected', 'Email unverified'];
  protected readonly search = signal('');
  protected readonly status = signal('');
  protected readonly companies = signal<Company[]>([]);
  protected readonly shown = computed(() => {
    const text = this.search().trim().toLowerCase();
    return this.companies()
      .filter((c) => (!this.status() || c.status === this.status()) &&
        [c.name, c.registrationNo, c.website, c.contact?.email].some((value) => value?.toLowerCase().includes(text)))
      // Companies that need a decision come first.
      .sort((a, b) => Number(b.status === 'Pending review') - Number(a.status === 'Pending review'));
  });
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  ngOnInit(): void { this.load(); }

  protected action(company: Company): string {
    return company.status === 'Pending review' ? 'Review' : 'View';
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');
    this.companyService.list().subscribe({
      next: (companies) => { this.loading.set(false); this.companies.set(companies); },
      error: (error: ApiError) => { this.loading.set(false); this.error.set(error.message); }
    });
  }
}
