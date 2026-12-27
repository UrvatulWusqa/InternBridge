import { Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PlacementService } from '../core/placement.service';
import { DayPipe } from '../shared/day';
import { FormList } from '../shared/form-list';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { Progress } from '../shared/progress';
import { StatusBadge } from '../shared/status-badge';
import { internshipText } from './internship-text';

@Component({
  imports: [RouterLink, DayPipe, FormList, ListState, PageHeader, Panel, Progress, StatusBadge],
  template: `
    <app-page-header heading="My internship" [intro]="internship() ? internship()!.role + ' at ' + internship()!.companyName : ''">
      @if (internship(); as i) { <app-status-badge [status]="i.status" /> }
    </app-page-header>
    <app-list-state [loading]="list.loading()" [error]="list.error()" (retry)="list.load()" />
    @if (internship(); as i) {
      <div class="notice" [class.bad]="ended()" role="status">
        <strong>{{ text().title }}</strong> {{ text().text }}
        @if (ended() && i.statusHistory.at(-1)?.comment; as comment) { <div class="text">Reason: {{ comment }}</div> }
      </div>
      @if (!ended()) { <app-panel heading="Progress"><app-progress [status]="i.status" /></app-panel> }
      @if (i.status === 'Awaiting agreement') { 
        <app-panel heading="Needed before you start">
          <div class="stack">
            <app-form-list [internship]="i" />
            <p><a routerLink="/student/documents"><strong>Download the templates and upload the forms</strong></a></p>
          </div>
        </app-panel>
      }
      <app-panel heading="Details">
        <dl class="facts wide">
          <div><dt>Start</dt><dd>{{ i.startDate | day: 'd MMMM y' }}</dd></div>
          <div><dt>End</dt><dd>{{ i.endDate | day: 'd MMMM y' }}</dd></div>
          <div><dt>Mode</dt><dd>{{ i.mode }}, {{ i.hoursPerWeek }} hours a week</dd></div>
          <div><dt>Faculty supervisor</dt><dd>{{ i.facultySupervisor?.name ?? 'Not assigned yet' }}</dd></div>
          <div><dt>Site supervisor</dt><dd>{{ i.siteSupervisor.name }}</dd></div>
          <div><dt>Source</dt><dd>{{ i.source === 'Platform' ? 'InternBridge vacancy' : 'Arranged by you' }}</dd></div>
        </dl>
      </app-panel>
      @if (ended()) { <div class="row"><a class="btn" routerLink="/student/vacancies">Find an internship</a></div> }
    } @else if (list.value()) {
      <app-panel>
        <div class="stack">
          <p>You have no internship yet. Accept an offer, or ask the Internship Office to approve one that you arranged yourself.</p>
          <div class="row"><a class="btn" routerLink="/student/vacancies">Find an internship</a></div>
        </div>
      </app-panel>
    }
  `
})
export class MyInternship implements OnInit {
  private readonly placements = inject(PlacementService);
  protected readonly list = new Loader(() => this.placements.internships());
  /** The newest one. Older ones were rejected, cancelled or finished. */
  protected readonly internship = computed(() => this.list.value()?.[0]);
  protected readonly ended = computed(() => ['Rejected', 'Cancelled'].includes(this.internship()?.status ?? ''));
  protected readonly text = computed(() => internshipText[this.internship()!.status]);

  ngOnInit(): void { this.list.load(); }
}
