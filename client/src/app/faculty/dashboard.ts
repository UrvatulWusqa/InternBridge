import { Component, OnInit, inject } from '@angular/core';
import { PlacementService } from '../core/placement.service';
import { DayPipe } from '../shared/day';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { StatusBadge } from '../shared/status-badge';

@Component({
  imports: [DayPipe, ListState, PageHeader, Panel, StatusBadge],
  template: `
    <app-page-header heading="My interns" intro="Interns appear here when the Internship Office assigns them to you." />
    <app-panel [flush]="true">
      <app-list-state [loading]="list.loading()" [error]="list.error()" [empty]="!list.value()?.length" emptyText="No interns are assigned to you yet." (retry)="list.load()" />
      @if (list.value()?.length) {
        <table class="table">
          <thead><tr><th style="width: 26%">Intern</th><th style="width: 28%">Company</th><th style="width: 26%">Dates</th><th>Status</th></tr></thead>
          <tbody>
            @for (i of list.value(); track i.id) {
              <tr>
                <th scope="row"><div>{{ i.student.name }}</div><div class="sub">{{ i.student.registrationNo }}</div></th>
                <td><div>{{ i.companyName }}</div><div class="sub">{{ i.role }}</div></td>
                <td>{{ i.startDate | day: 'd MMM' }} to {{ i.endDate | day }}</td>
                <td><app-status-badge [status]="i.status" /></td>
              </tr>
            }
          </tbody>
        </table>
      }
    </app-panel>
  `
})
export class FacultyDashboard implements OnInit {
  private readonly placements = inject(PlacementService);
  protected readonly list = new Loader(() => this.placements.internships());

  ngOnInit(): void { this.list.load(); }
}
