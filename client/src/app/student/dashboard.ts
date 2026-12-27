import { DatePipe, formatDate } from '@angular/common';
import { Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { ExtrasService } from '../core/extras.service';
import { WeeklyLog, WorkDocument } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { DayPipe, TimePipe } from '../shared/day';
import { isWebLink } from '../shared/form-errors';
import { firstName } from '../shared/greeting';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { NextTask } from '../shared/next-task';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { Progress } from '../shared/progress';
import { StatusBadge } from '../shared/status-badge';
import { formTitles, formsToUpload, isLog, submitted, titleOf } from '../shared/work';
import { internshipText } from './internship-text';

@Component({
  imports: [DatePipe, RouterLink, DayPipe, TimePipe, StatusBadge, ListState, NextTask, PageHeader, Panel, Progress],
  template: `
    <app-page-header [heading]="'Welcome back, ' + name()" [intro]="intro()" />
    <app-list-state [loading]="!data.value() && data.loading()" [error]="data.error()" (retry)="data.load()" />
    @if (data.value()) {
      @if (interviews()[0]; as i) {
        <app-next-task [heading]="'Your interview with ' + i.companyName" [text]="i.vacancyTitle" link="/student/applications" action="View interview">
          <div class="interview">
            <strong>{{ i.date | day: 'EEEE, d MMMM' }}, {{ i.start | time }} to {{ i.end | time }}</strong> (Pakistan time)
            <div>{{ i.mode }}: @if (isWebLink(i.locationOrLink)) { <a [href]="i.locationOrLink" target="_blank" rel="noopener noreferrer">{{ i.locationOrLink }}</a> } @else { {{ i.locationOrLink }} }</div>
            @if (interviews().length > 1) { <div>You have {{ interviews().length - 1 }} more after this one.</div> }
          </div>
        </app-next-task>
      }
      @if (task(); as t) { <app-next-task [heading]="t.heading" [text]="t.text" [link]="t.link" [action]="t.action" /> }
      <app-panel heading="Internship progress">
        <div class="stack">
          <app-progress [status]="internship()?.status" />
          <p class="small">{{ internship() ? text() : 'You have no internship yet.' }}</p>
        </div>
      </app-panel>
      @if (internship(); as i) {
        <div class="with-side" style="--side: 320px">
          <app-panel heading="Coming up" [flush]="true">
            @if (comingUp().length) {
              <table class="table">
                <thead><tr><th>What</th><th style="width: 28%">Due</th><th style="width: 30%">Status</th></tr></thead>
                <tbody>@for (w of comingUp(); track w.title) { <tr><th scope="row">{{ w.title }}</th><td data-label="Due">{{ w.item.due | day }}</td><td data-label="Status"><app-status-badge [status]="w.item.status" [tone]="w.item.overdue ? 'bad' : undefined" /></td></tr> }</tbody>
              </table>
            } @else { <p class="muted" style="padding: 20px">Nothing to submit now.</p> }
          </app-panel>
          <app-panel heading="Your supervisors">
            <div class="stack">
              <dl class="facts single"><div><dt>Faculty supervisor</dt><dd>{{ i.facultySupervisor?.name ?? 'Not assigned yet' }}</dd></div><div><dt>Site supervisor</dt><dd>{{ i.siteSupervisor.name }}</dd></div></dl>
              <a routerLink="/student/internship"><strong>View internship</strong></a>
            </div>
          </app-panel>
        </div>
      }
      @if (updates().length) {
        <app-panel heading="Recent updates">
          <div class="stack" style="gap: 10px">@for (u of updates(); track u.id) { <p><strong [class.old]="u.outdated">{{ u.message }}</strong> on {{ u.createdAt | date: 'd MMMM' }} @if (u.outdated) { <app-status-badge [status]="u.outdated" tone="neutral" /> }</p> }</div>
        </app-panel>
      }
    }
  `,
  // An interview can move while the page is open, so it loads again when the person returns to it.
  host: { '(window:focus)': 'data.load()' },
  styles: `.interview { margin-top: 10px; overflow-wrap: anywhere; } .interview a { color: #fff; }`
})
export class StudentDashboard implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly placements = inject(PlacementService);
  private readonly extras = inject(ExtrasService);
  protected readonly data = new Loader(() => forkJoin({
    profile: this.placements.profile(), applications: this.placements.applications(), internships: this.placements.internships(),
    notifications: this.extras.notifications(), interviews: this.extras.interviews()
  }));
  /** Interviews that are still to come, soonest first. */
  protected readonly interviews = computed(() => this.data.value()?.interviews ?? []);
  protected readonly isWebLink = isWebLink;
  protected readonly updates = computed(() => this.data.value()?.notifications.items.slice(0, 4) ?? []);
  protected readonly comingUp = computed(() => {
    const internship = this.internship();
    if (!internship || !['Active', 'Documents due'].includes(internship.status)) return [];
    return [...internship.logs, ...internship.documents].filter((item) => !submitted(item))
      .sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5).map((item) => ({ item, title: titleOf(item) }));
  });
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
    const form = this.internship() && formsToUpload(this.internship()!)[0];
    if (form) {
      const again = !!this.internship()!.forms?.[form];
      return { heading: `Upload your ${formTitles[form].toLowerCase()}${again ? ' again' : ''}`,
        text: again ? 'The Internship Office did not approve it.' : 'Your internship cannot start without it.', link: `/student/documents/${form}`, action: 'Open form' };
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
    if (this.interviews().length) return null; // The interview is the next thing to do.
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
