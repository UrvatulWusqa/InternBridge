import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ApiError } from '../core/api.service';
import { Internship, WeeklyLog } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { DayPipe, today } from '../shared/day';
import { ListState } from '../shared/list-state';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { StatusBadge } from '../shared/status-badge';
import { reviewBadge, submitted } from '../shared/work';
import { WorkViewer } from '../shared/work-dialog';
import { NoWork, hasStarted } from './no-work';
import { UploadForm } from './upload-form';

@Component({
  imports: [DayPipe, ListState, NoWork, PageHeader, Panel, StatusBadge, UploadForm],
  template: `
    <app-page-header heading="Weekly logs" intro="Upload one activity log for each week of your internship." />
    <app-list-state [loading]="loading()" [error]="loadError()" (retry)="load()" />
    @if (loaded()) {
      @if (!started()) { <app-no-work /> }
      @else {
        @if (saved()) { <div class="notice good" role="status">{{ saved() }}</div> }
        @if (log(); as l) {
          <app-panel [heading]="'Week ' + l.week + ': ' + (l.start | day: 'd MMMM') + ' to ' + (l.end | day: 'd MMMM')">
            <app-status-badge panelAction [status]="(l.overdue ? 'Was due ' : 'Due ') + (l.due | day: 'd MMMM')" [tone]="l.overdue ? 'bad' : 'warn'" />
            <div class="stack">
              @for (r of requests(); track r.who) { <div class="notice warn"><strong>{{ r.who }} asked for changes.</strong><div class="text">{{ r.comment }}</div></div> }
              <p>Use the same file every week: add the tasks and hours of week {{ l.week }}, then upload it again.</p>
              <app-upload-form templateKey="log" [button]="submitted(l) ? 'Submit again' : 'Submit log'" [send]="send" (sent)="sent($event)" />
              @if (l.tasks && !l.file) { <div><strong>What you wrote online before</strong><p class="text">{{ l.tasks }}</p></div> }
            </div>
          </app-panel>
        } @else { <app-panel><p class="muted">There is no log to submit now.</p></app-panel> }
        <app-panel heading="All logs" [flush]="true">
          <table class="table">
            <thead><tr><th style="width: 14%">Week</th><th style="width: 24%">Dates</th><th style="width: 19%">Site supervisor</th><th style="width: 19%">Faculty</th><th></th></tr></thead>
            <tbody>
              @for (l of opened(); track l.week) {
                <tr>
                  <th scope="row">Week {{ l.week }}</th>
                  <td>{{ l.start | day: 'd MMM' }} to {{ l.end | day: 'd MMM' }}@if (l.late) { <div class="sub">Late{{ l.counts === undefined ? '' : l.counts ? ', counts' : ', does not count' }}</div> }</td>
                  <td>@if (reviewBadge(l, 'siteReview'); as b) { <app-status-badge [status]="b.text" [tone]="b.tone" /> }</td>
                  <td>@if (reviewBadge(l, 'facultyReview'); as b) { <app-status-badge [status]="b.text" [tone]="b.tone" /> }</td>
                  <td><div class="actions">
                    @if (submitted(l)) { <button class="link" type="button" [attr.aria-label]="'View week ' + l.week" (click)="viewer.open(l)">View</button> }
                    @if (l.week === week()) { <span class="small">Open above</span> }
                    @else if (l.editable) { <button class="link" type="button" [attr.aria-label]="(submitted(l) ? 'Replace week ' : 'Upload week ') + l.week" (click)="choose(l)">{{ submitted(l) ? 'Replace' : 'Upload' }}</button> }
                  </div></td>
                </tr>
              }
            </tbody>
          </table>
        </app-panel>
      }
    }
  `,
  styles: `.actions { display: flex; gap: 18px; align-items: center; }`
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
  protected readonly saved = signal('');
  protected readonly week = signal(0);
  protected readonly started = computed(() => hasStarted(this.internship()));
  protected readonly opened = computed(() => (this.internship()?.logs ?? []).filter((l) => l.opens <= today()).reverse());
  protected readonly log = computed(() => this.opened().find((l) => l.week === this.week()));
  protected readonly requests = computed(() => [
    { who: 'Your site supervisor', review: this.log()?.siteReview }, { who: 'Your faculty supervisor', review: this.log()?.facultyReview }
  ].filter((r) => r.review?.decision === 'Changes asked').map((r) => ({ who: r.who, comment: r.review!.comment })));
  protected readonly send = (file: File) => {
    const { id, week } = this.log()!;
    return this.placements.uploadLog(this.internship()!.id, id, week, file);
  };

  ngOnInit(): void { this.load(); }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.placements.myInternship().subscribe({
      next: (internship) => { this.loading.set(false); this.loaded.set(true); this.show(internship); },
      error: (error: ApiError) => { this.loading.set(false); this.loadError.set(error.message); }
    });
  }

  /** Opens the oldest log that the student still has to upload or change. */
  private show(internship: Internship | null): void {
    this.internship.set(internship);
    const todo = internship?.logs.find((l) => l.editable && (!submitted(l) || [l.siteReview, l.facultyReview].some((r) => r?.decision === 'Changes asked')));
    this.week.set(todo?.week ?? 0);
  }

  protected choose(log: WeeklyLog): void {
    this.saved.set('');
    this.week.set(log.week);
    window.scrollTo({ top: 0 });
  }

  protected sent(internship: Internship): void {
    this.saved.set(`Your log for week ${this.week()} was submitted.`);
    this.show(internship);
  }
}
