import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiError } from '../core/api.service';
import { CompanyService } from '../core/company.service';
import { Company, Internship, InternshipStatus } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { DayPipe } from '../shared/day';
import { StatusBadge } from '../shared/status-badge';
import { ListState } from '../shared/list-state';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';

interface Task { label: string; who: string; since: string; link: string }

import { formsToCheck } from '../shared/work';
import { lateWork } from './document-checks';

@Component({
  imports: [DatePipe, RouterLink, ListState, PageHeader, Panel, DayPipe, StatusBadge],
  template: `
    <app-page-header heading="Internship Office" intro="Work waiting for you, oldest first." />
    @if (!loading() && !error()) {
      <div class="cards">
        @for (card of cards(); track card.text) {
          <app-panel>
            <div class="stack" style="gap: 6px"><div class="count">{{ card.count }}</div><p>{{ card.text }}</p><a class="link" [routerLink]="card.link">{{ card.action }}</a></div>
          </app-panel>
        }
      </div>
    }
    <app-panel heading="To do" [flush]="true">
      <app-list-state [loading]="loading()" [error]="error()" [empty]="!tasks().length" emptyText="Nothing is waiting for you." (retry)="load()" />
      @if (tasks().length) {
        <table class="table">
          <thead><tr><th style="width: 36%">Task</th><th style="width: 34%">Who</th><th>Waiting since</th></tr></thead>
          <tbody>
            @for (task of tasks(); track task.link) {
              <tr><td><a class="link" [routerLink]="task.link">{{ task.label }}</a></td><td data-label="Who">{{ task.who }}</td><td data-label="Waiting since">{{ task.since | date: 'd MMM y' }}</td></tr>
            }
          </tbody>
        </table>
      }
    </app-panel>
    @if (overdue().length) {
      <app-panel heading="Problems to follow up" [flush]="true">
        <table class="table">
          <thead><tr><th style="width: 36%">Problem</th><th style="width: 34%">Who</th><th>Details</th></tr></thead>
          <tbody>
            @for (i of overdue(); track i.id) {
              <tr><td><app-status-badge status="Evaluation overdue" tone="warn" /></td>
                <th scope="row"><a [routerLink]="['/officer/marks', i.id]">{{ i.companyName }}</a><div class="sub">{{ i.student.name }}</div></th>
                <td data-label="Details">Was due {{ i.evaluations.company?.due | day }}</td></tr>
            }
          </tbody>
        </table>
      </app-panel>
    }
  `
})
export class OfficerDashboard implements OnInit {
  private readonly companies = inject(CompanyService);
  private readonly placements = inject(PlacementService);
  protected readonly tasks = signal<Task[]>([]);
  /** Companies that did not evaluate in time. */
  protected readonly overdue = signal<Internship[]>([]);
  protected readonly cards = computed(() => {
    const count = (label: string) => this.tasks().filter((task) => task.label === label).length;
    return [
      { count: count('Review company'), text: 'companies to review', link: '/officer/companies', action: 'Review' },
      { count: count('Approve placement'), text: 'placements to approve', link: '/officer/placements', action: 'Approve' },
      { count: count('Assign supervisor'), text: 'supervisors to assign', link: '/officer/placements', action: 'Assign' },
      { count: count('Check forms'), text: 'students with forms to check', link: '/officer/placements', action: 'Check' },
      { count: count('Decide late work'), text: 'late submissions', link: '/officer/documents', action: 'Decide' },
      { count: count('Enter office marks'), text: 'ready for marks', link: '/officer/marks', action: 'Enter marks' }
    ];
  });
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  ngOnInit(): void { this.load(); }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin([this.companies.list('Pending review'), this.placements.internships()]).subscribe({
      next: ([companies, internships]) => {
        this.loading.set(false);
        const tasks = [...companies.map(companyTask), ...internships.filter((i) => i.status in placementTasks).map(placementTask), ...formTasks(internships), ...workTasks(internships)];
        this.overdue.set(internships.filter((i) => i.evaluations.company?.overdue));
        this.tasks.set(tasks.sort((a, b) => a.since.localeCompare(b.since)));
      },
      error: (error: ApiError) => { this.loading.set(false); this.error.set(error.message); }
    });
  }
}

/** A company has been waiting since it last entered "Pending review". */
function companyTask(company: Company): Task {
  return {
    label: 'Review company', who: company.name, link: `/officer/companies/${company._id}`,
    since: company.reviewHistory.at(-1)?.at ?? company.createdAt
  };
}

const placementTasks: Partial<Record<InternshipStatus, string>> = {
  'Pending approval': 'Approve placement', 'Awaiting supervisor': 'Assign supervisor'
};

function placementTask(internship: Internship): Task {
  return {
    label: placementTasks[internship.status]!, who: internship.student.name, link: `/officer/placements/${internship.id}`,
    since: internship.statusHistory.at(-1)?.at ?? internship.createdAt
  };
}

/** Forms that a student submitted and nobody has checked. */
const formTasks = (internships: Internship[]): Task[] => internships.filter((i) => formsToCheck(i).length).map((i) => ({
  label: 'Check forms', who: i.student.name, link: `/officer/placements/${i.id}`, since: formsToCheck(i).map((key) => i.forms![key]!.at).sort()[0]
}));

function workTasks(internships: Internship[]): Task[] {
  return [
    ...lateWork(internships).map(({ internship, item }) =>
      ({ label: 'Decide late work', who: internship.student.name, link: '/officer/documents', since: item.submittedAt! })),
    ...internships.filter((i) => i.evaluations.office?.open).map((i) =>
      ({ label: 'Enter office marks', who: i.student.name, link: `/officer/marks/${i.id}`, since: i.statusHistory.at(-1)!.at }))
  ];
}
