import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { CompanyService } from '../core/company.service';
import { Company } from '../core/models';
import { ListState } from '../shared/list-state';

@Component({
  imports: [RouterLink, ListState],
  template: `
    <h1>Internship Office</h1>
    <p class="page-intro">Companies waiting for your decision are listed first.</p>
    <section class="panel">
      <h2>Waiting for review</h2>
      <app-list-state [loading]="loading()" [error]="error()" [empty]="!waiting().length"
        emptyText="No company is waiting for review." (retry)="load()" />
      @for (company of waiting(); track company._id) {
        <p><a [routerLink]="['/officer/companies', company._id]">{{ company.name }}</a> <span class="muted">{{ company.contact?.name }}</span></p>
      }
    </section>
    <section class="panel">
      <h2>Set up the semester</h2>
      <p><a routerLink="/officer/students">Upload the eligible student list</a> so that students can sign up.</p>
      <p><a routerLink="/officer/invitations">Invite faculty supervisors</a> by email.</p>
    </section>
  `
})
export class OfficerDashboard implements OnInit {
  private readonly companies = inject(CompanyService);
  protected readonly waiting = signal<Company[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');

  ngOnInit(): void { this.load(); }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');
    this.companies.list('Pending review').subscribe({
      next: (companies) => { this.loading.set(false); this.waiting.set(companies); },
      error: (error: ApiError) => { this.loading.set(false); this.error.set(error.message); }
    });
  }
}
