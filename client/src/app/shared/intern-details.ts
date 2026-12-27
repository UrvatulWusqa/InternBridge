import { Component, OnInit, computed, inject, input } from '@angular/core';
import { AuthService } from '../core/auth.service';
import { PlacementService } from '../core/placement.service';
import { DayPipe } from './day';
import { FormList } from './form-list';
import { ListState } from './list-state';
import { Loader } from './loader';
import { PageHeader } from './page-header';
import { Panel } from './panel';
import { Progress } from './progress';
import { StatusBadge } from './status-badge';
import { hasWork } from './work';
import { WorkPanels } from './work-panels';

/** One intern, for the faculty supervisor and the company. The API decides what each of them receives. */
@Component({
  imports: [DayPipe, FormList, ListState, PageHeader, Panel, Progress, StatusBadge, WorkPanels],
  template: `
    <app-page-header [heading]="intern.value()?.student?.name ?? 'Intern'" [backLink]="isFaculty() ? '/faculty/interns' : '/recruiter/interns'"
      [backText]="isFaculty() ? 'My interns' : 'Interns'" [intro]="intern.value() ? intern.value()!.role + ' at ' + intern.value()!.companyName : ''">
      @if (intern.value(); as i) { <app-status-badge [status]="i.shownStatus" /> }
    </app-page-header>
    <app-list-state [loading]="intern.loading()" [error]="intern.error()" (retry)="intern.load()" />
    @if (intern.value(); as i) {
      <app-panel heading="Progress"><app-progress [status]="i.status" /></app-panel>
      @if (isFaculty() && i.status === 'Awaiting agreement') { 
        <app-panel heading="Forms before the start">
          <div class="stack">
            <p>The student fills in the agreement, gets your signature on it, and uploads it. The Internship Office then checks both forms.</p>
            <app-form-list [internship]="i" />
          </div>
        </app-panel>
      }
      <div class="with-side">
        @if (started()) { <app-work-panels [internship]="i" /> }
        @else { <app-panel heading="Work"><p class="muted">{{ isFaculty() ? 'Logs and documents appear' : 'The proposal appears' }} here once the internship has started.</p></app-panel> }
        <app-panel heading="Details">
          <dl class="facts single">
            <div><dt>Registration number</dt><dd>{{ i.student.registrationNo }}</dd></div>
            <div><dt>Dates</dt><dd>{{ i.startDate | day: 'd MMMM y' }} to {{ i.endDate | day: 'd MMMM y' }}</dd></div>
            <div><dt>Mode</dt><dd>{{ i.mode }}, {{ i.hoursPerWeek }} hours a week</dd></div>
            <div><dt>Site supervisor</dt><dd>{{ i.siteSupervisor.name }}</dd></div>
            <div><dt>Faculty supervisor</dt><dd>{{ i.facultySupervisor?.name ?? 'Not assigned yet' }}</dd></div>
            <div><dt>Email</dt><dd class="text">{{ i.student.email }}</dd></div>
            <div><dt>Contact number</dt><dd>{{ i.student.contact }}</dd></div>
          </dl>
        </app-panel>
      </div>
    }
  `
})
export class InternDetails implements OnInit {
  private readonly placements = inject(PlacementService);
  private readonly user = inject(AuthService).user;
  readonly id = input.required<string>();
  protected readonly intern = new Loader(() => this.placements.internship(this.id()));
  protected readonly isFaculty = computed(() => this.user()?.role === 'faculty');
  protected readonly started = computed(() =>
    !!this.intern.value() && hasWork(this.intern.value()!));

  ngOnInit(): void { this.intern.load(); }
}
