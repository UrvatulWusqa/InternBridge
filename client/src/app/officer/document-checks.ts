import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { Internship, WeeklyLog, WorkDocument } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { ConfirmService } from '../shared/confirm-dialog';
import { DayPipe } from '../shared/day';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { StatusBadge } from '../shared/status-badge';
import { checkBadge, hasWork, isLog, kindOf, submitted, submittedText, titleOf } from '../shared/work';
import { WorkViewer } from '../shared/work-dialog';

/** Late work that still needs a decision. */
export const lateWork = (internships: Internship[]) => internships
  .filter((i) => ['Active', 'Documents due', 'Under evaluation'].includes(i.status))
  .flatMap((internship) => [...internship.logs, ...internship.documents]
    .filter((item) => item.late && item.counts === undefined).map((item) => ({ internship, item, title: titleOf(item) })));

@Component({
  imports: [RouterLink, DayPipe, ListState, PageHeader, Panel, StatusBadge],
  template: `
    <app-page-header heading="Document checks" intro="Late work is accepted, but you decide whether it counts." />
    @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
    @if (moved(); as m) {
      <div class="notice good" role="status">The internship of {{ m.student.name }} moved to Marks. The submitted documents and logs are there too.
        <a class="link" [routerLink]="['/officer/marks', m.id]">Open in Marks</a></div>
    }
    <app-panel heading="Late submissions to decide" [flush]="true">
      <app-list-state [loading]="!list.value() && list.loading()" [error]="list.error()" [empty]="!late().length" emptyText="No late work waits for a decision." (retry)="list.load()" />
      @if (late().length) {
        <table class="table">
          <thead><tr><th style="width: 26%">Student</th><th style="width: 24%">Document</th><th style="width: 14%">Late by</th><th></th></tr></thead>
          <tbody>
            @for (l of late(); track l.item.id) {
              <tr>
                <th scope="row"><div>{{ l.internship.student.name }}</div><div class="sub">{{ l.internship.student.registrationNo }}</div></th>
                <td data-label="Document"><button class="link" type="button" (click)="open(l.internship, l.item)">{{ l.title }}</button></td>
                <td data-label="Late by">{{ lateBy(l.item) }}</td>
                <td><div class="row" style="gap: 8px">
                  <button class="btn btn-outline" type="button" [disabled]="saving()" (click)="decide(l.item, true)">Counts</button>
                  <button class="btn btn-outline" type="button" [disabled]="saving()" (click)="decide(l.item, false)">Does not count</button>
                </div></td>
              </tr>
            }
          </tbody>
        </table>
      }
    </app-panel>
    <app-panel heading="Final documents missing" [flush]="true">
      @if (missing().length) {
        <table class="table">
          <thead><tr><th style="width: 26%">Student</th><th style="width: 34%">Missing</th><th style="width: 18%">Due</th><th></th></tr></thead>
          <tbody>
            @for (m of missing(); track m.internship.id) {
              <tr>
                <th scope="row"><div>{{ m.internship.student.name }}</div><div class="sub">{{ m.internship.student.registrationNo }}</div></th>
                <td data-label="Missing">{{ m.titles }}</td><td data-label="Due">{{ m.due | day }}</td>
                <td><button class="btn btn-outline" type="button" [disabled]="saving()" [attr.aria-label]="'Start evaluation of ' + m.internship.student.name" (click)="start(m.internship)">Start evaluation</button></td>
              </tr>
            }
          </tbody>
        </table>
      } @else if (list.value()) { <p class="muted" style="padding: 20px">No final documents are missing.</p> }
    </app-panel>
    <app-panel heading="All student documents" [flush]="true">
      @if (all().length) {
        <table class="table">
          <thead><tr><th style="width: 26%">Student</th><th style="width: 20%">Submitted</th><th style="width: 20%">Status</th><th></th></tr></thead>
          <tbody>
            @for (i of all(); track i.id) {
              <tr>
                <th scope="row"><div>{{ i.student.name }}</div><div class="sub">{{ i.student.registrationNo }}</div></th>
                <td data-label="Submitted">{{ submittedText(i) }}</td>
                <td data-label="Status"><app-status-badge [status]="i.shownStatus" /></td>
                <td><div class="row" style="gap: 0 16px">
                  <a class="link" [routerLink]="['/officer/placements', i.id]" [attr.aria-label]="'View the documents of ' + i.student.name">View documents</a>
                  @if (['Under evaluation', 'Passed', 'Failed'].includes(i.status)) { <a class="link" [routerLink]="['/officer/marks', i.id]" [attr.aria-label]="'Open the marks of ' + i.student.name">Open marks</a> }
                </div></td>
              </tr>
            }
          </tbody>
        </table>
      } @else if (list.value()) { <p class="muted" style="padding: 20px">No internship has started yet.</p> }
    </app-panel>
    <p class="small">Starting evaluation without documents lets supervisors enter marks. The student can no longer submit the missing work.</p>
  `
})
export class DocumentChecks implements OnInit {
  private readonly placements = inject(PlacementService);
  private readonly confirm = inject(ConfirmService);
  private readonly viewer = inject(WorkViewer);
  protected readonly list = new Loader(() => this.placements.internships());
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  /** The internship whose evaluation was just started. */
  protected readonly moved = signal<Internship | null>(null);
  protected readonly submittedText = submittedText;
  protected readonly all = computed(() => (this.list.value() ?? []).filter(hasWork));
  protected readonly late = computed(() => lateWork(this.list.value() ?? []));
  protected readonly missing = computed(() => (this.list.value() ?? []).filter((i) => i.status === 'Documents due').map((internship) => {
    const documents = internship.documents.filter((d) => ['finalReport', 'summary'].includes(d.type) && !submitted(d));
    return { internship, titles: documents.map((d) => d.title).join(', '), due: documents[0]?.due };
  }));

  ngOnInit(): void { this.list.load(); }

  protected lateBy(item: WeeklyLog | WorkDocument): string {
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date(item.submittedAt!));
    const days = Math.round((Date.parse(day) - Date.parse(item.due)) / 86_400_000);
    return `${days} ${days === 1 ? 'day' : 'days'}`;
  }

  /** The list has no texts, so the internship is loaded before its document is shown. */
  protected open(internship: Internship, item: WeeklyLog | WorkDocument): void {
    this.placements.internship(internship.id).subscribe({
      next: (full) => this.viewer.open([...full.logs, ...full.documents].find((i) => i.id === item.id && isLog(i) === isLog(item))!),
      error: (error: ApiError) => this.error.set(error.message)
    });
  }

  protected decide(item: WeeklyLog | WorkDocument, counts: boolean): void {
    this.save(this.placements.setCounts(kindOf(item), item.id!, counts));
  }

  protected start(internship: Internship): void {
    this.confirm.ask({
      title: `Start the evaluation of ${internship.student.name}?`,
      text: ['The internship moves to Marks with everything that was submitted.',
        'The student can no longer submit missing work, and gets 0 marks for a missing final report.'],
      items: [...internship.documents, ...internship.logs].map((item) => {
        const { text, tone } = checkBadge(item);
        return { label: titleOf(item), status: text === 'On time' ? 'Submitted' : text, tone };
      }),
      confirm: 'Start evaluation', danger: true
    }).subscribe(() => this.save(this.placements.setInternshipStatus(internship.id, 'Under evaluation', ''), internship));
  }

  private save(request: ReturnType<PlacementService['setCounts']>, moved: Internship | null = null): void {
    this.saving.set(true);
    this.moved.set(null);
    this.error.set('');
    request.subscribe({
      next: () => { this.saving.set(false); this.moved.set(moved); this.list.load(); },
      error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); this.list.load(); }
    });
  }
}
