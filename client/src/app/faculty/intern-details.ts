import { Component, OnInit, inject, input } from '@angular/core';
import { PlacementService } from '../core/placement.service';
import { Agreement } from '../shared/agreement';
import { DayPipe } from '../shared/day';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { Progress } from '../shared/progress';
import { StatusBadge } from '../shared/status-badge';

@Component({
  imports: [Agreement, DayPipe, ListState, PageHeader, Panel, Progress, StatusBadge],
  template: `
    <app-page-header [heading]="intern.value()?.student?.name ?? 'Intern'" backLink="/faculty/interns" backText="My interns"
      [intro]="intern.value() ? intern.value()!.role + ' at ' + intern.value()!.companyName : ''">
      @if (intern.value(); as i) { <app-status-badge [status]="i.status" /> }
    </app-page-header>
    <app-list-state [loading]="intern.loading()" [error]="intern.error()" (retry)="intern.load()" />
    @if (intern.value(); as i) {
      <app-panel heading="Progress"><app-progress [status]="i.status" /></app-panel>
      @if (i.status === 'Awaiting agreement') { <app-agreement [internship]="i" (accepted)="intern.value.set($event)" /> }
      <app-panel heading="Details">
        <dl class="facts wide">
          <div><dt>Registration number</dt><dd>{{ i.student.registrationNo }}</dd></div>
          <div><dt>Dates</dt><dd>{{ i.startDate | day: 'd MMMM y' }} to {{ i.endDate | day: 'd MMMM y' }}</dd></div>
          <div><dt>Mode</dt><dd>{{ i.mode }}, {{ i.hoursPerWeek }} hours a week</dd></div>
          <div><dt>Site supervisor</dt><dd>{{ i.siteSupervisor.name }}</dd></div>
          <div><dt>Email</dt><dd>{{ i.student.email }}</dd></div>
          <div><dt>Contact number</dt><dd>{{ i.student.contact }}</dd></div>
        </dl>
      </app-panel>
    }
  `
})
export class InternDetails implements OnInit {
  private readonly placements = inject(PlacementService);
  readonly id = input.required<string>();
  protected readonly intern = new Loader(() => this.placements.internship(this.id()));

  ngOnInit(): void { this.intern.load(); }
}
