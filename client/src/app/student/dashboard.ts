import { formatDate } from '@angular/common';
import { Component, OnInit, computed, inject } from '@angular/core';
import { forkJoin } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { WeeklyLog, WorkDocument } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { firstName } from '../shared/greeting';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { NextTask } from '../shared/next-task';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { Progress } from '../shared/progress';
import { isLog, submitted, titleOf } from '../shared/work';
import { internshipText } from './internship-text';

@Component({
  imports: [ListState, NextTask, PageHeader, Panel, Progress],
  template: `
    <app-page-header [heading]="'Welcome back, ' + name()" [intro]="intro()" />
    <app-list-state [loading]="data.loading()" [error]="data.error()" (retry)="data.load()" />
    @if (data.value()) {
      @if (task(); as t) { <app-next-task [heading]="t.heading" [text]="t.text" [link]="t.link" [action]="t.action" /> }
      <app-panel heading="Internship progress">
        <div class="stack">
          <app-progress [status]="internship()?.status" />
          <p class="small">{{ internship() ? text() : 'You have no internship yet.' }}</p>
        </div>
      </app-panel>
    }
  `
})
export class StudentDashboard implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly placements = inject(PlacementService);
  protected readonly data = new Loader(() => forkJoin({
    profile: this.placements.profile(), applications: this.placements.applications(), internships: this.placements.internships()
  }));
  protected readonly name = computed(() => firstName(this.auth.user()?.name));
  protected readonly internship = computed(() =>
    this.data.value()?.internships.find((i) => !['Rejected', 'Cancelled'].includes(i.status)));
  protected readonly intro = computed(() => {
    const internship = this.internship();
    return internship ? `${internship.role} at ${internship.companyName}` : this.auth.user()?.registrationNo ?? '';
  });
  protected readonly text = computed(() => {
    const { title, text } = internshipText[this.internship()!.status];
    return `${title} ${text}`;
  });

  /** The one thing to do next. */
  protected readonly task = computed(() => {
    const { profile, applications } = this.data.value()!;
    if (this.internship()?.status === 'Awaiting agreement' && !this.internship()!.agreement.student) {
      return { heading: 'Accept the internship agreement', text: 'Your internship cannot start without it.', link: '/student/internship', action: 'Read and accept' };
    }
    const work = this.nextWork();
    if (work) return work;
    if (this.internship()) {
      return { heading: 'Follow your placement', text: this.text(), link: '/student/internship', action: 'View internship' };
    }
    const offer = applications.find((a) => a.status === 'Offered');
    if (offer) {
      return { heading: `Answer the offer from ${offer.companyName}`, text: offer.vacancy.title, link: '/student/applications', action: 'View offer' };
    }
    if (!profile.contact || !profile.cvFile) {
      return { heading: 'Complete your profile', text: 'Add your skills, contact number and CV before you apply.', link: '/student/profile', action: 'Open profile' };
    }
    return { heading: 'Find an internship', text: 'Apply to a vacancy, or request one that you arranged yourself.', link: '/student/vacancies', action: 'See vacancies' };
  });

  /** The work that is due first, or that a supervisor sent back. */
  private nextWork() {
    const internship = this.internship();
    if (!internship) return null;
    if (internship.result) return { heading: 'Your result is ready', text: `${internship.result.total} of 100 marks`, link: '/student/result', action: 'View result' };
    const asked = (item: WeeklyLog | WorkDocument) =>
      item.status === 'Changes asked' || (isLog(item) && [item.siteReview, item.facultyReview].some((r) => r?.decision === 'Changes asked'));
    const item = [...internship.logs, ...internship.documents].filter((i) => i.editable && (!submitted(i) || asked(i)))
      .sort((a, b) => a.due.localeCompare(b.due))[0];
    if (!item) return null;
    const due = formatDate(`${item.due}T00:00:00+05:00`, 'd MMMM', 'en-US', '+0500');
    return {
      heading: asked(item) ? `Change your ${titleOf(item).toLowerCase()}` : `Submit your ${titleOf(item).toLowerCase()}`,
      text: asked(item) ? 'A supervisor asked for changes.' : `${item.overdue ? 'It was' : 'It is'} due on ${due}.`,
      link: isLog(item) ? '/student/logs' : '/student/documents', action: isLog(item) ? 'Open weekly logs' : 'Open documents'
    };
  }

  ngOnInit(): void { this.data.load(); }
}
