import { Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { PlacementService } from '../core/placement.service';
import { ListState } from './list-state';
import { Loader } from './loader';
import { PageHeader } from './page-header';
import { Panel } from './panel';
import { StatusBadge } from './status-badge';
import { submittedText } from './work';

/** Internships that can be marked or are already marked, for the faculty supervisor and the officer. */
@Component({
  imports: [RouterLink, ListState, PageHeader, Panel, StatusBadge],
  template: `
    <app-page-header heading="Marks" intro="You can enter marks once the final documents are in." />
    <app-panel [flush]="true">
      <app-list-state [loading]="list.loading()" [error]="list.error()" [empty]="!shown().length" emptyText="No internship is ready for marks yet." (retry)="list.load()" />
      @if (shown().length) {
        <table class="table">
          <thead><tr><th style="width: 24%">Student</th><th style="width: 22%">Company</th><th style="width: 20%">Submitted work</th><th style="width: 15%">Your marks</th><th>{{ isOfficer() ? 'Result' : 'Status' }}</th></tr></thead>
          <tbody>
            @for (i of shown(); track i.id) {
              <tr>
                <th scope="row"><div>{{ i.student.name }}</div><div class="sub">{{ i.student.registrationNo }}</div></th>
                <td data-label="Company"><div>{{ i.companyName }}</div><div class="sub">{{ i.role }}</div></td>
                <td data-label="Submitted work"><a class="link" [routerLink]="i.id" [attr.aria-label]="'View the submitted work of ' + i.student.name">{{ submittedText(i) }}</a></td>
                <td data-label="Your marks">
                  @if (i.evaluations[type()]; as e) {
                    <a class="link" [routerLink]="i.id" [attr.aria-label]="(e.submitted ? 'View the marks of ' : 'Enter marks for ') + i.student.name">{{ e.submitted ? e.total + ' / ' + e.max : 'Enter marks' }}</a>
                  }
                </td>
                <td [attr.data-label]="isOfficer() ? 'Result' : 'Status'"><app-status-badge [status]="i.status" />@if (i.result) { <div class="sub">{{ i.result.total }} of 100</div> }</td>
              </tr>
            }
          </tbody>
        </table>
      }
    </app-panel>
  `
})
export class MarksList implements OnInit {
  private readonly placements = inject(PlacementService);
  private readonly user = inject(AuthService).user;
  protected readonly submittedText = submittedText;
  protected readonly list = new Loader(() => this.placements.internships());
  protected readonly isOfficer = computed(() => this.user()?.role === 'officer');
  protected readonly type = computed(() => (this.isOfficer() ? 'office' : 'faculty'));
  /** The ones that still need marks come first. */
  protected readonly shown = computed(() => (this.list.value() ?? []).filter((i) => ['Under evaluation', 'Passed', 'Failed'].includes(i.status))
    .sort((a, b) => Number(!!a.evaluations[this.type()]?.submitted) - Number(!!b.evaluations[this.type()]?.submitted)));

  ngOnInit(): void { this.list.load(); }
}
