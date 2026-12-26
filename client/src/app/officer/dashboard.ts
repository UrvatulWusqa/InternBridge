import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiError } from '../core/api.service';
import { CompanyService } from '../core/company.service';
import { Company, Internship, InternshipStatus } from '../core/models';
import { PlacementService } from '../core/placement.service';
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
  private readonly placements = inject(PlacementService);
  protected readonly tasks = signal<Task[]>([]);
  protected readonly cards = computed(() => {
    const count = (label: string) => this.tasks().filter((task) => task.label === label).length;
    return [
      { count: count('Review company'), text: 'companies to review', link: '/officer/companies', action: 'Review' },
      { count: count('Approve placement'), text: 'placements to approve', link: '/officer/placements', action: 'Approve' },
      { count: count('Assign supervisor'), text: 'supervisors to assign', link: '/officer/placements', action: 'Assign' },
      { count: count('Accept agreement'), text: 'agreements to accept', link: '/officer/placements', action: 'Accept' }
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
        const tasks = [...companies.map(companyTask), ...internships.filter((i) => i.status in placementTasks && !i.agreement.officer).map(placementTask)];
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
  'Pending approval': 'Approve placement', 'Awaiting supervisor': 'Assign supervisor',
  'Awaiting agreement': 'Accept agreement'
};

function placementTask(internship: Internship): Task {
  return {
    label: placementTasks[internship.status]!, who: internship.student.name, link: `/officer/placements/${internship.id}`,
    since: internship.statusHistory.at(-1)?.at ?? internship.createdAt
  };
}
