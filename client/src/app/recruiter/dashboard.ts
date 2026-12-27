import { Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { CompanyService } from '../core/company.service';
import { ExtrasService } from '../core/extras.service';
import { ApplicationStatus } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { firstName, greeting } from '../shared/greeting';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { NextTask } from '../shared/next-task';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { RequestNotice } from '../shared/request-notice';
import { waitingFor } from '../shared/work';
import { companyStatusText } from './company-status-text';

@Component({
  imports: [RouterLink, ListState, NextTask, PageHeader, Panel, RequestNotice],
  template: `
    <app-page-header [heading]="heading()" [intro]="company()?.name ?? ''" />
    <app-list-state [loading]="data.loading()" [error]="data.error()" (retry)="data.load()" />
    @if (asked(); as c) { <app-request-notice [company]="c" [link]="true" /> }
    @else if (task(); as t) { <app-next-task [heading]="t.heading" [text]="t.text" [link]="t.link" [action]="t.action" /> }
    @if (company()?.status === 'Approved' && data.value()) {
      <div class="cards">
        @for (card of cards(); track card.text) {
          <app-panel>
            <div class="stack" style="gap: 6px"><div class="count">{{ card.count }}</div><p>{{ card.text }}</p><a class="link" [routerLink]="card.link">{{ card.action }}</a></div>
          </app-panel>
        }
      </div>
    }
  `
})
export class RecruiterDashboard implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly placements = inject(PlacementService);
  private readonly extras = inject(ExtrasService);
  private readonly companies = inject(CompanyService);
  protected readonly data = new Loader(() => forkJoin({ vacancies: this.placements.vacancies(), applications: this.placements.applications(), internships: this.placements.internships(),
    interviews: this.extras.interviews(), companies: this.companies.list() }));
  /** The company, while the Internship Office waits for more information. */
  protected readonly asked = computed(() => this.data.value()?.companies.find((c) => c.status === 'More info needed'));
  protected readonly company = computed(() => this.auth.user()?.company);
  protected readonly heading = computed(() => `${greeting()}, ${firstName(this.auth.user()?.name)}`);

  protected readonly task = computed(() => {
    const company = this.company();
    const data = this.data.value();
    if (!company) return null;
    if (company.status !== 'Approved') {
      const status = companyStatusText[company.status];
      return { heading: status.title.slice(0, -1), text: status.text, link: '/recruiter/company', action: status.action };
    }
    if (!data) return null;
    const evaluate = data.internships.filter((i) => i.evaluations.company?.open);
    if (evaluate.length) {
      return { heading: `Evaluate ${evaluate[0].student.name}`, text: 'The internship has ended. The student needs your marks for the result.', link: `/recruiter/interns/${evaluate[0].id}/evaluate`, action: 'Open evaluation' };
    }
    const work = waitingFor('recruiter', data.internships).length;
    if (work) {
      return { heading: `Review the work of your interns`, text: `${work} ${work === 1 ? 'log or document waits' : 'logs and documents wait'} for you.`, link: '/recruiter/interns', action: 'Review' };
    }
    if (!data.vacancies.length && !data.internships.length) {
      return { heading: 'Post your first vacancy', text: 'Your company is approved. Students see a vacancy as soon as you post it.', link: '/recruiter/vacancies/new', action: 'Post a vacancy' };
    }
    const waiting = this.count('Applied');
    return waiting
      ? { heading: `Review ${waiting} new ${waiting === 1 ? 'applicant' : 'applicants'}`, text: 'Shortlist the students you want to know better.', link: '/recruiter/applicants', action: 'Review applicants' }
      : null;
  });
  protected readonly cards = computed(() => [
    { count: this.count('Applied'), text: 'new applicants', link: '/recruiter/applicants', action: 'Review applicants' },
    { count: this.count('Shortlisted'), text: 'shortlisted', link: '/recruiter/applicants', action: 'Make offers' },
    { count: this.data.value()?.interviews.length ?? 0, text: 'interviews coming up', link: '/recruiter/interviews', action: 'View interviews' },
    { count: this.data.value()?.vacancies.filter((v) => v.shownStatus === 'Open').length ?? 0, text: 'open vacancies', link: '/recruiter/vacancies', action: 'View vacancies' }
  ]);

  private count(status: ApplicationStatus): number {
    return this.data.value()?.applications.filter((a) => a.status === status).length ?? 0;
  }

  /** The officer may have changed the status since this person signed in. */
  ngOnInit(): void {
    this.auth.refresh().subscribe({ error: () => {} });
    this.data.load();
  }
}
