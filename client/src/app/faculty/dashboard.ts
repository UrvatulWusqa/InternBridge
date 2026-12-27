import { Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PlacementService } from '../core/placement.service';
import { DayPipe } from '../shared/day';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { StatusBadge } from '../shared/status-badge';
import { logsDone, waitingFor } from '../shared/work';

@Component({
  imports: [RouterLink, DayPipe, ListState, PageHeader, Panel, StatusBadge],
  template: `
    <app-page-header heading="My interns" intro="Interns appear here when the Internship Office assigns them to you." />
    <app-panel [flush]="true">
      <app-list-state [loading]="list.loading()" [error]="list.error()" [empty]="!list.value()?.length" emptyText="No interns are assigned to you yet." (retry)="list.load()" />
      @if (list.value()?.length) {
        <table class="table">
          <thead><tr><th style="width: 24%">Intern</th><th style="width: 24%">Company</th><th class="number" style="width: 12%">Logs</th><th style="width: 20%">Status</th><th>To do</th></tr></thead>
          <tbody>
            @for (i of list.value(); track i.id) {
              <tr>
                <th scope="row"><a [routerLink]="['/faculty/interns', i.id]">{{ i.student.name }}</a><div class="sub">{{ i.student.registrationNo }}</div></th>
                <td data-label="Company"><div>{{ i.companyName }}</div><div class="sub">{{ i.role }}</div></td>
                <td data-label="Logs" class="number">{{ logsDone(i) }} of {{ i.logs.length }}</td>
                <td data-label="Status"><app-status-badge [status]="i.status" /></td>
                <td data-label="To do">
                  @if (i.evaluations.faculty?.open) { <a class="link" [routerLink]="['/faculty/marks', i.id]">Enter marks</a> }
                  @else if (waitingFor('faculty', [i])[0]; as item) { <a class="link" routerLink="/faculty/reviews" [queryParams]="{ item: item.id }">{{ item.title }}</a> }
                </td>
              </tr>
            }
          </tbody>
        </table>
      }
    </app-panel>
    @if (agreements().length) {
      <app-panel heading="Agreement to accept">
        <div class="stack">
          @for (i of agreements(); track i.id) {
            <div class="row between">
              <div><div><strong>{{ i.student.name }}</strong>, {{ i.role }} at {{ i.companyName }}</div>
                <div class="small">{{ i.startDate | day: 'd MMMM y' }} to {{ i.endDate | day: 'd MMMM y' }}</div></div>
              <a class="btn btn-outline" [routerLink]="['/faculty/interns', i.id]" [attr.aria-label]="'Read and accept the agreement of ' + i.student.name">Read and accept</a>
            </div>
          }
        </div>
      </app-panel>
    }
  `
})
export class FacultyDashboard implements OnInit {
  private readonly placements = inject(PlacementService);
  protected readonly logsDone = logsDone;
  protected readonly waitingFor = waitingFor;
  protected readonly list = new Loader(() => this.placements.internships());
  protected readonly agreements = computed(() =>
    (this.list.value() ?? []).filter((i) => i.status === 'Awaiting agreement' && !i.agreement.faculty));

  ngOnInit(): void { this.list.load(); }
}
