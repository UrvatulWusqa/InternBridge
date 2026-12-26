import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiError } from '../core/api.service';
import { Internship, WeeklyLog } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { DayPipe, today } from '../shared/day';
import { Field, InputDirective } from '../shared/field';
import { showServerErrors } from '../shared/form-errors';
import { ListState } from '../shared/list-state';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { StatusBadge } from '../shared/status-badge';
import { reviewBadge, submitted } from '../shared/work';
import { WorkViewer } from '../shared/work-dialog';
import { NoWork, hasStarted } from './no-work';

@Component({
  imports: [ReactiveFormsModule, DayPipe, Field, InputDirective, ListState, NoWork, PageHeader, Panel, StatusBadge],
  template: `
    <app-page-header heading="Weekly logs" intro="One log for each week of your internship." />
    <app-list-state [loading]="loading()" [error]="loadError()" (retry)="load()" />
    @if (loaded()) {
      @if (!started()) { <app-no-work /> }
      @else {
        @if (saved()) { <div class="notice good" role="status">{{ saved() }}</div> }
        @if (log(); as l) {
          <app-panel [heading]="'Week ' + l.week + ': ' + (l.start | day: 'd MMMM') + ' to ' + (l.end | day: 'd MMMM')">
            <app-status-badge panelAction [status]="(l.overdue ? 'Was due ' : 'Due ') + (l.due | day: 'd MMMM')" [tone]="l.overdue ? 'bad' : 'warn'" />
            <form class="stack" style="gap: 18px" [formGroup]="form" (ngSubmit)="save(false)" novalidate>
              @for (r of requests(); track r.who) { <div class="notice warn"><strong>{{ r.who }} asked for changes.</strong><div class="text">{{ r.comment }}</div></div> }
              @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
              <app-field label="Tasks performed" hint="List your main tasks." [messages]="{ required: 'Write what you did this week.' }"><textarea appInput rows="4" maxlength="4000" formControlName="tasks"></textarea></app-field>
              <app-field label="Hours worked" style="max-width: 260px" [messages]="{ required: 'Enter your hours.' }"><input appInput type="number" min="0" max="100" step="0.5" formControlName="hours" /></app-field>
              <div class="row">
                <button class="btn" type="submit" [disabled]="saving()">{{ submitted(l) ? 'Submit again' : 'Submit log' }}</button>
                @if (!submitted(l)) { <button class="btn btn-outline" type="button" [disabled]="saving()" (click)="save(true)">Save draft</button> }
              </div>
            </form>
          </app-panel>
        } @else { <app-panel><p class="muted">There is no log to write now.</p></app-panel> }
        <app-panel heading="All logs" [flush]="true">
          <table class="table">
            <thead><tr><th style="width: 13%">Week</th><th style="width: 32%">Tasks</th><th class="number" style="width: 9%">Hours</th><th style="width: 17%">Site supervisor</th><th style="width: 17%">Faculty</th><th></th></tr></thead>
            <tbody>
              @for (l of opened(); track l.week) {
                <tr>
                  <th scope="row">Week {{ l.week }}</th>
                  <td><div class="clip">{{ l.tasks }}</div>@if (l.late) { <div class="sub">Late{{ l.counts === undefined ? '' : l.counts ? ', counts' : ', does not count' }}</div> }</td>
                  <td class="number">{{ l.hours }}</td>
                  <td>@if (reviewBadge(l, 'siteReview'); as b) { <app-status-badge [status]="b.text" [tone]="b.tone" /> }</td>
                  <td>@if (reviewBadge(l, 'facultyReview'); as b) { <app-status-badge [status]="b.text" [tone]="b.tone" /> }</td>
                  <td>
                    @if (l.week === week()) { <span class="small">Open above</span> }
                    @else if (l.editable) { <button class="link" type="button" [attr.aria-label]="(submitted(l) ? 'Edit week ' : 'Write week ') + l.week" (click)="choose(l)">{{ submitted(l) ? 'Edit' : 'Write' }}</button> }
                    @else if (submitted(l)) { <button class="link" type="button" [attr.aria-label]="'View week ' + l.week" (click)="viewer.open(l)">View</button> }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </app-panel>
      }
    }
  `,
  styles: `.clip { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }`
})
export class WeeklyLogs implements OnInit {
  private readonly placements = inject(PlacementService);
  protected readonly viewer = inject(WorkViewer);
  protected readonly submitted = submitted;
  protected readonly reviewBadge = reviewBadge;
  protected readonly internship = signal<Internship | null>(null);
  protected readonly loaded = signal(false);
  protected readonly loading = signal(false);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly saved = signal('');
  protected readonly error = signal('');
  protected readonly week = signal(0);
  protected readonly started = computed(() => hasStarted(this.internship()));
  protected readonly opened = computed(() => (this.internship()?.logs ?? []).filter((l) => l.opens <= today()).reverse());
  protected readonly log = computed(() => this.opened().find((l) => l.week === this.week()));
  protected readonly requests = computed(() => [
    { who: 'Your site supervisor', review: this.log()?.siteReview }, { who: 'Your faculty supervisor', review: this.log()?.facultyReview }
  ].filter((r) => r.review?.decision === 'Changes asked').map((r) => ({ who: r.who, comment: r.review!.comment })));
  protected readonly form = inject(NonNullableFormBuilder).group({
    tasks: ['', Validators.required], hours: [null as number | null, [Validators.required, Validators.min(0), Validators.max(100)]]
  });

  ngOnInit(): void { this.load(); }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.placements.myInternship().subscribe({
      next: (internship) => { this.loading.set(false); this.loaded.set(true); this.show(internship); },
      error: (error: ApiError) => { this.loading.set(false); this.loadError.set(error.message); }
    });
  }

  /** Opens the oldest log that the student still has to write or change. */
  private show(internship: Internship | null): void {
    this.internship.set(internship);
    const todo = internship?.logs.find((l) => l.editable && (!submitted(l) || [l.siteReview, l.facultyReview].some((r) => r?.decision === 'Changes asked')));
    this.fill(todo);
  }

  protected choose(log: WeeklyLog): void {
    this.saved.set('');
    this.fill(log);
    window.scrollTo({ top: 0 });
  }

  private fill(log?: WeeklyLog): void {
    this.week.set(log?.week ?? 0);
    this.error.set('');
    this.form.reset({ tasks: log?.tasks ?? '', hours: log?.hours ?? null });
  }

  protected save(draft: boolean): void {
    if (!draft) this.form.markAllAsTouched();
    if ((!draft && this.form.invalid) || this.saving()) return;
    this.saving.set(true);
    this.saved.set('');
    this.error.set('');
    const { id, week } = this.log()!;
    this.placements.saveLog(this.internship()!.id, id, { week, ...this.form.getRawValue(), draft }).subscribe({
      next: (internship) => {
        this.saving.set(false);
        this.saved.set(draft ? `The draft for week ${week} was saved.` : `Your log for week ${week} was submitted.`);
        this.show(internship);
      },
      error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); showServerErrors(this.form, error); }
    });
  }
}
