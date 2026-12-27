import { Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PlacementService } from '../core/placement.service';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { StatusBadge } from '../shared/status-badge';

@Component({
  imports: [RouterLink, ListState, PageHeader, Panel, StatusBadge],
  template: `
    <app-page-header heading="Placements" />
    <app-panel heading="Waiting for approval" [flush]="true">
      <app-list-state [loading]="list.loading()" [error]="list.error()" [empty]="!waiting().length" emptyText="No placement is waiting." (retry)="list.load()" />
      @if (waiting().length) {
        <table class="table">
          <thead><tr><th style="width: 26%">Student</th><th style="width: 32%">Company and role</th><th style="width: 20%">Route</th><th></th></tr></thead>
          <tbody>
            @for (i of waiting(); track i.id) {
              <tr>
                <th scope="row"><div>{{ i.student.name }}</div><div class="sub">{{ i.student.registrationNo }}</div></th>
                <td data-label="Company and role"><div>{{ i.companyName }}</div><div class="sub">{{ i.role }}</div></td>
                <td data-label="Route"><app-status-badge [status]="i.source" /></td>
                <td><a class="link" [routerLink]="i.id" [attr.aria-label]="'Review the placement of ' + i.student.name">Review</a></td>
              </tr>
            }
          </tbody>
        </table>
      }
    </app-panel>
    <app-panel heading="All internships" [flush]="true">
      @if (others().length) {
        <table class="table">
          <thead><tr><th style="width: 26%">Student</th><th style="width: 26%">Company</th><th style="width: 26%">Faculty supervisor</th><th>Status</th></tr></thead>
          <tbody>
            @for (i of others(); track i.id) {
              <tr>
                <th scope="row"><a [routerLink]="i.id">{{ i.student.name }}</a><div class="sub">{{ i.student.registrationNo }}</div></th>
                <td data-label="Company">{{ i.companyName }}</td>
                <td data-label="Faculty supervisor">{{ i.facultySupervisor?.name ?? 'Not assigned' }}</td>
                <td data-label="Status"><app-status-badge [status]="i.shownStatus" /></td>
              </tr>
            }
          </tbody>
        </table>
      } @else if (list.value()) { <p class="muted" style="padding: 20px">No internships yet.</p> }
    </app-panel>
  `
})
export class PlacementList implements OnInit {
  private readonly placements = inject(PlacementService);
  protected readonly list = new Loader(() => this.placements.internships());
  /** Oldest first, because they have waited longest. */
  protected readonly waiting = computed(() => (this.list.value() ?? []).filter((i) => i.status === 'Pending approval').reverse());
  protected readonly others = computed(() => (this.list.value() ?? []).filter((i) => i.status !== 'Pending approval'));

  ngOnInit(): void { this.list.load(); }
}
