import { Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Internship } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { DayPipe } from '../shared/day';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { ReviewQueue } from '../shared/review-queue';
import { StatusBadge } from '../shared/status-badge';
import { logsDone } from '../shared/work';

@Component({
  imports: [RouterLink, DayPipe, ListState, PageHeader, Panel, ReviewQueue, StatusBadge],
  template: `
    <app-page-header heading="Interns" intro="Review their work, and evaluate each intern once after the internship ends." />
    <app-panel heading="Your interns" [flush]="true">
      <app-list-state [loading]="!list.value() && list.loading()" [error]="list.error()" [empty]="!interns().length" emptyText="Interns appear here after a student accepts your offer." (retry)="list.load()" />
      @if (interns().length) {
        <table class="table">
          <thead><tr><th style="width: 26%">Intern</th><th style="width: 21%">Dates</th><th style="width: 21%">Status</th><th class="number" style="width: 10%">Logs</th><th>Evaluation</th></tr></thead>
          <tbody>
            @for (i of interns(); track i.id) {
              <tr>
                <th scope="row"><a [routerLink]="i.id">{{ i.student.name }}</a><div class="sub">{{ i.role }}</div></th>
                <td data-label="Dates">{{ i.startDate | day: 'd MMM' }} to {{ i.endDate | day }}</td>
                <td data-label="Status"><app-status-badge [status]="i.shownStatus" /></td>
                <td data-label="Logs" class="number">{{ logsDone(i) }} of {{ i.logs.length }}</td>
                <td data-label="Evaluation">
                  @if (i.evaluations.company; as e) {
                    @if (e.submitted) { <app-status-badge [status]="e.total + ' / ' + e.max" tone="good" /> }
                    @else if (e.open) { <a class="link" [routerLink]="[i.id, 'evaluate']" [attr.aria-label]="'Evaluate ' + i.student.name">Evaluate</a>
                      <div class="sub">{{ e.overdue ? 'Was due' : 'Due' }} {{ e.due | day: 'd MMM' }}</div> }
                    @else { <span class="small">After {{ i.endDate | day: 'd MMM' }}</span> }
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      }
    </app-panel>
    @if (list.value()) { <app-review-queue [internships]="list.value()!" (reviewed)="list.load()" /> }
  `
})
export class Interns implements OnInit {
  private readonly placements = inject(PlacementService);
  protected readonly logsDone = logsDone;
  protected readonly list = new Loader(() => this.placements.internships());
  protected readonly interns = computed(() =>
    (this.list.value() ?? []).filter((i: Internship) => !['Pending approval', 'Rejected', 'Cancelled'].includes(i.status)));

  ngOnInit(): void { this.list.load(); }
}
