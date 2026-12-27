import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiError } from '../core/api.service';
import { FileService } from '../core/file.service';
import { Application, ApplicationStatus, Match } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { ConfirmService } from '../shared/confirm-dialog';
import { Field, InputDirective } from '../shared/field';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { StatusBadge, Tone } from '../shared/status-badge';

@Component({
  imports: [RouterLink, Field, InputDirective, ListState, PageHeader, Panel, StatusBadge],
  template: `
    <app-page-header heading="Applicants" [intro]="intro()" />
    @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
    <app-panel>
      <div class="filters">
        <app-field label="Vacancy">
          <select appInput #chosen (change)="choose(chosen.value)">
            <option value="">All vacancies</option>
            @for (v of data.value()?.vacancies; track v._id) { @if (v.status !== 'Draft') { <option [value]="v._id" [selected]="v._id === vacancy()">{{ v.title }}</option> } }
          </select>
        </app-field>
        <app-field label="Status">
          <select appInput #state (change)="status.set(state.value)"><option value="">All</option>@for (s of statuses; track s) { <option>{{ s }}</option> }</select>
        </app-field>
      </div>
    </app-panel>
    <app-panel [flush]="true">
      <app-list-state [loading]="data.loading()" [error]="data.error()" [empty]="!shown().length" emptyText="No applicants here yet." (retry)="data.load()" />
      @if (shown().length) {
        <table class="table">
          <thead><tr><th style="width: 25%">Student</th><th style="width: 22%">Match</th><th style="width: 9%">CV</th><th style="width: 15%">Status</th><th>Next step</th></tr></thead>
          <tbody>
            @for (a of shown(); track a.id) {
              <tr>
                <th scope="row"><div>{{ a.student!.name }}</div><div class="sub">{{ a.student!.program }}</div>
                  @if (!vacancy()) { <div class="sub">{{ a.vacancy.title }}</div> }</th>
                <td data-label="Match">@if (a.match; as m) { <div>{{ m.score }}%</div><div class="small">{{ missingText(m) }}</div> }@if (a.status !== 'Withdrawn') { <div class="small">{{ a.student!.contact }}</div> }</td>
                <td data-label="CV">@if (a.status !== 'Withdrawn') { <button class="link" type="button" [attr.aria-label]="'Open the CV of ' + a.student!.name" (click)="openCv(a)">Open</button> }</td>
                <td data-label="Status"><app-status-badge [status]="a.status" [tone]="tone(a)" /></td>
                <td data-label="Next step">
                  <div class="row" style="gap: 0 16px">
                    @if (a.status === 'Applied') { <button class="link" type="button" [disabled]="saving()" (click)="change(a, 'Shortlisted')">Shortlist</button> }
                    @if (a.status === 'Shortlisted' || a.status === 'Interview') { <a class="link" [routerLink]="[a.id, 'offer']">Make offer</a> }
                    @if (a.status === 'Shortlisted') { <a class="link" routerLink="/recruiter/interviews" [queryParams]="{ application: a.id }" [attr.aria-label]="'Schedule an interview with ' + a.student!.name">Interview</a> }
                    @if (canReject(a)) { <button class="link" type="button" [disabled]="saving()" [attr.aria-label]="'Reject ' + a.student!.name" (click)="reject(a)">Reject</button> }
                    @if (a.status === 'Offered') { <span class="small">Waiting for an answer</span> }
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      }
    </app-panel>
  `,
  styles: `
    .filters { display: grid; grid-template-columns: 1.7fr 1fr; gap: 16px; }
    @media (max-width: 767px) { .filters { grid-template-columns: minmax(0, 1fr); } }
  `
})
export class Applicants implements OnInit {
  private readonly placements = inject(PlacementService);
  private readonly files = inject(FileService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);
  /** From ?vacancy= in the address, so the choice survives a refresh. */
  readonly vacancy = input<string>();
  protected readonly statuses: ApplicationStatus[] = ['Applied', 'Shortlisted', 'Interview', 'Offered', 'Accepted', 'Rejected', 'Declined', 'Withdrawn'];
  protected readonly data = new Loader(() => forkJoin({ vacancies: this.placements.vacancies(), applications: this.placements.applications() }));
  protected readonly status = signal('');
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly shown = computed(() => (this.data.value()?.applications ?? []).filter((a) =>
    (!this.vacancy() || a.vacancy.id === this.vacancy()) && (!this.status() || a.status === this.status())));
  protected readonly intro = computed(() => {
    const vacancy = this.data.value()?.vacancies.find((v) => v._id === this.vacancy());
    if (!vacancy) return 'Everyone who applied to your vacancies.';
    const people = vacancy.applicants === 1 ? '1 applicant' : `${vacancy.applicants} applicants`;
    return `${vacancy.title} · ${people} for ${vacancy.seats} ${vacancy.seats === 1 ? 'seat' : 'seats'}, ${vacancy.filledSeats} filled`;
  });

  ngOnInit(): void { this.data.load(); }

  protected choose(vacancy: string): void { this.router.navigate([], { queryParams: { vacancy: vacancy || null } }); }
  protected tone(a: Application): Tone | undefined { return a.status === 'Rejected' ? 'neutral' : undefined; }
  protected missingText({ missing }: Match): string {
    if (!missing.length) return 'Has every skill';
    return missing.length === 1 ? `Missing ${missing[0]}` : `Missing ${missing.length} skills`;
  }
  protected canReject(a: Application): boolean { return ['Applied', 'Shortlisted', 'Interview'].includes(a.status); }

  protected reject(a: Application): void {
    this.confirm.ask({
      title: `Reject ${a.student!.name}?`, text: ['The student cannot apply to this vacancy again. You cannot undo this.'], confirm: 'Reject applicant', danger: true
    }).subscribe(() => this.change(a, 'Rejected'));
  }

  protected change(a: Application, status: string): void {
    this.saving.set(true);
    this.error.set('');
    this.placements.setApplicationStatus(a.id, { status }).subscribe({
      next: () => { this.saving.set(false); this.data.load(); },
      error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); this.data.load(); }
    });
  }

  protected openCv(a: Application): void {
    this.files.open(a.student!.cvFile!, `${a.student!.name}.pdf`).subscribe({ error: (error: ApiError) => this.error.set(error.message) });
  }
}
