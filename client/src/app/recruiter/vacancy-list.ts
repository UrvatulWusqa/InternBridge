import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { PlacementService } from '../core/placement.service';
import { DayPipe } from '../shared/day';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { StatusBadge } from '../shared/status-badge';

@Component({
  imports: [RouterLink, DayPipe, ListState, PageHeader, Panel, StatusBadge],
  template: `
    <app-page-header heading="Vacancies">
      @if (approved()) { <a class="btn" routerLink="new">Post a vacancy</a> }
    </app-page-header>
    @if (!approved()) { <div class="notice warn">You can post vacancies once the Internship Office has approved your company.</div> }
    <app-panel [flush]="true">
      <app-list-state [loading]="list.loading()" [error]="list.error()" [empty]="!list.value()?.length" emptyText="You have not posted a vacancy yet." (retry)="list.load()" />
      @if (list.value()?.length) {
        <table class="table">
          <thead><tr><th style="width: 34%">Vacancy</th><th style="width: 19%">Apply by</th><th class="number" style="width: 14%">Seats filled</th>
            <th class="number" style="width: 13%">Applicants</th><th>Status</th></tr></thead>
          <tbody>
            @for (v of list.value(); track v._id) {
              <tr>
                <td><a class="link" [routerLink]="v._id">{{ v.title }}</a></td>
                <td data-label="Apply by">{{ v.deadline | day }}</td>
                <td data-label="Seats filled" class="number">{{ v.filledSeats }} of {{ v.seats }}</td>
                <td data-label="Applicants" class="number">@if (v.applicants) { <a routerLink="/recruiter/applicants" [queryParams]="{ vacancy: v._id }">{{ v.applicants }}</a> } @else { 0 }</td>
                <td data-label="Status"><app-status-badge [status]="v.shownStatus" /></td>
              </tr>
            }
          </tbody>
        </table>
      }
    </app-panel>
    <p class="small">A vacancy closes by itself when its seats are full or its deadline passes.</p>
  `
})
export class VacancyList implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly placements = inject(PlacementService);
  protected readonly list = new Loader(() => this.placements.vacancies());

  ngOnInit(): void {
    this.list.load();
    this.auth.refresh().subscribe({ error: () => {} }); // The officer may just have approved the company.
  }

  protected approved(): boolean { return this.auth.user()?.company?.status === 'Approved'; }
}
