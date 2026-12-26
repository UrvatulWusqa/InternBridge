import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { CompanyService } from '../core/company.service';
import { Company } from '../core/models';
import { ListState } from '../shared/list-state';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';

interface Task { label: string; who: string; since: string; link: string }

@Component({
  imports: [DatePipe, RouterLink, ListState, PageHeader, Panel],
  template: `
    <app-page-header heading="Internship Office" intro="Work waiting for you, oldest first." />
    @if (!loading() && !error()) {
      <div class="cards">
        <app-panel>
          <div class="stack" style="gap: 6px">
            <div class="count">{{ tasks().length }}</div>
            <p>{{ tasks().length === 1 ? 'company' : 'companies' }} to review</p>
            <a class="link" routerLink="/officer/companies">Review</a>
          </div>
        </app-panel>
      </div>
    }
    <app-panel heading="To do" [flush]="true">
      <app-list-state [loading]="loading()" [error]="error()" [empty]="!tasks().length" emptyText="Nothing is waiting for you." (retry)="load()" />
      @if (tasks().length) {
        <table class="table">
          <thead><tr><th style="width: 36%">Task</th><th style="width: 34%">Who</th><th>Waiting since</th></tr></thead>
          <tbody>
            @for (task of tasks(); track task.link) {
              <tr><td><a class="link" [routerLink]="task.link">{{ task.label }}</a></td><td>{{ task.who }}</td><td>{{ task.since | date: 'd MMM y' }}</td></tr>
            }
          </tbody>
        </table>
      }
    </app-panel>
  `
})
export class OfficerDashboard implements OnInit {
  private readonly companies = inject(CompanyService);
  protected readonly tasks = signal<Task[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  ngOnInit(): void { this.load(); }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');
    this.companies.list('Pending review').subscribe({
      next: (companies) => { this.loading.set(false); this.tasks.set(companies.map(toTask).sort((a, b) => a.since.localeCompare(b.since))); },
      error: (error: ApiError) => { this.loading.set(false); this.error.set(error.message); }
    });
  }
}

/** A company has been waiting since it last entered "Pending review". */
function toTask(company: Company): Task {
  return {
    label: 'Review company', who: company.name, link: `/officer/companies/${company._id}`,
    since: company.reviewHistory.at(-1)?.at ?? company.createdAt
  };
}
