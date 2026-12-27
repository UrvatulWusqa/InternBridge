import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { WeeklyLog, WorkDocument } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { ConfirmService } from './confirm-dialog';
import { DayPipe, today } from './day';
import { Field, InputDirective } from './field';
import { ListState } from './list-state';
import { Loader } from './loader';
import { PageHeader } from './page-header';
import { Panel } from './panel';
import { StatusBadge } from './status-badge';
import { checkBadge, logsDone, submitted, titleOf } from './work';
import { WorkContent } from './work-content';
import { WorkList } from './work-list';

const ROWS = {
  faculty: [{ key: 'finalReport', label: 'Final report', max: 20 }, { key: 'logsAndProgress', label: 'Weekly logs and progress reports', max: 20 }],
  office: [{ key: 'proposal', label: 'Design proposal', max: 5 }, { key: 'weeklyLogs', label: 'Weekly logs', max: 5 }, { key: 'finalReport', label: 'Final report', max: 10 }]
};

/** The faculty supervisor's 40 marks or the officer's 20 marks, beside the submitted work. */
@Component({
  imports: [RouterLink, DayPipe, Field, InputDirective, ListState, PageHeader, Panel, StatusBadge, WorkContent, WorkList],
  template: `
    <app-page-header [heading]="'Marks: ' + (intern.value()?.student?.name ?? '')" [backLink]="isOfficer() ? '/officer/marks' : '/faculty/marks'" backText="Marks"
      [intro]="intern.value() ? intern.value()!.role + ' at ' + intern.value()!.companyName : ''">
      @if (intern.value(); as i) { <app-status-badge [status]="i.status" /> }
    </app-page-header>
    <app-list-state [loading]="intern.loading()" [error]="intern.error()" (retry)="intern.load()" />
    @if (intern.value(); as i) {
      @if (message()) { <div class="notice good" role="status">{{ message() }}</div> }
      <div class="with-side" style="--side: 320px">
        <div class="stack-wide">
          <app-panel [heading]="isOfficer() ? 'Office marks' : 'Your 40 marks'">
            <div class="stack" style="gap: 18px">
              @for (row of rows(); track row.key) {
                <div class="mark">
                  <div><strong>{{ row.label }}</strong><div class="small">{{ about(row.key) }}</div></div>
                  <div>
                    <app-field [label]="'Marks out of ' + row.max"><input appInput type="number" min="0" [max]="row.max" step="0.5" #box
                      [value]="scores()[row.key] ?? ''" [disabled]="!open()" [attr.aria-label]="row.label + ', marks out of ' + row.max" (input)="enter(row.key, box.value)" /></app-field>
                    @if (errors()['scores.' + row.key]; as text) { <div class="field-error">{{ text }}</div> }
                  </div>
                </div>
              }
              <div class="row between"><strong>{{ isOfficer() ? 'Office total' : 'Your total' }}</strong><span class="count">{{ total() }} / {{ isOfficer() ? 20 : 40 }}</span></div>
              @if (!isOfficer()) {
                <app-field label="Comments (optional)" hint="The student sees them with the result.">
                  <textarea appInput rows="3" maxlength="2000" #note [value]="comments()" [disabled]="!open()" (input)="written.set(note.value)"></textarea>
                </app-field>
              }
              @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
              @if (open()) {
                <p class="small">You cannot change {{ isOfficer() ? 'these' : 'your' }} marks after submitting. Half marks are allowed.</p>
                <div class="row">
                  <button class="btn" type="button" [disabled]="saving()" (click)="submit()">Submit marks</button>
                  <button class="btn btn-outline" type="button" [disabled]="saving()" (click)="save(true)">Save draft</button>
                </div>
              } @else {
                <p class="small">{{ own()?.submitted ? 'These marks were submitted and cannot change.' : 'Marks open once the final documents are in.' }}</p>
              }
            </div>
          </app-panel>
          @if (shown(); as item) {
            <app-panel id="preview" [heading]="'Preview: ' + titleOf(item)"><app-work-content [item]="item" /></app-panel>
          }
        </div>
        <div class="stack-wide">
          @if (i.result; as r) {
            <app-panel heading="Result"><div class="row between"><span class="count">{{ r.total }} / 100</span><app-status-badge [status]="i.status" /></div></app-panel>
          }
          @if (isOfficer()) {
            <app-panel heading="Other marks">
              <div class="stack">
                <div class="checks">
                  @for (o of others(); track o.label) { <div>{{ o.label }} <app-status-badge [status]="o.text" [tone]="o.done ? 'good' : 'warn'" /></div> }
                </div>
                @if (i.evaluations.company; as c) {
                  @if (!c.submitted) {
                    <p>The company's evaluation {{ c.overdue ? 'was' : 'is' }} due on {{ c.due | day: 'd MMMM' }}.</p>
                    <button class="btn btn-outline" type="button" [disabled]="saving() || i.remindedOn === today" (click)="remind()">{{ i.remindedOn === today ? 'Reminded today' : 'Send reminder' }}</button>
                  }
                }
                <p class="small">The result appears when all marks are in. The student needs 60 or more to pass.</p>
              </div>
            </app-panel>
          }
          <app-panel heading="Submitted work">
            <app-work-list [internship]="i" [current]="shown() ? titleOf(shown()!) : ''" (opened)="show($event)" />
            <a class="link" [routerLink]="[isOfficer() ? '/officer/placements' : '/faculty/interns', i.id]">View internship details</a>
          </app-panel>
        </div>
      </div>
    }
  `,
  styles: `
    .mark { display: grid; grid-template-columns: 1fr 170px; gap: 16px; align-items: end; padding-bottom: 18px; border-bottom: 1px solid var(--line); }
    @media (max-width: 767px) { .mark { grid-template-columns: minmax(0, 1fr); gap: 10px; } }
  `
})
export class MarksForm implements OnInit {
  private readonly placements = inject(PlacementService);
  private readonly confirm = inject(ConfirmService);
  private readonly user = inject(AuthService).user;
  readonly id = input.required<string>();
  protected readonly today = today();
  protected readonly submitted = submitted;
  protected readonly titleOf = titleOf;
  protected readonly intern = new Loader(() => this.placements.internship(this.id()));
  protected readonly isOfficer = computed(() => this.user()?.role === 'officer');
  protected readonly rows = computed(() => ROWS[this.isOfficer() ? 'office' : 'faculty']);
  protected readonly own = computed(() => this.intern.value()?.evaluations[this.isOfficer() ? 'office' : 'faculty']);
  protected readonly open = computed(() => !!this.own()?.open);
  // Changes made here win over the draft that was loaded. An emptied field is null.
  private readonly changed = signal<Record<string, number | null>>({});
  protected readonly scores = computed<Record<string, number | null>>(() => ({ ...this.own()?.scores, ...this.changed() }));
  protected readonly total = computed(() => this.rows().reduce((sum, { key }) => sum + (this.scores()[key] ?? 0), 0));
  protected readonly written = signal<string | null>(null);
  protected readonly comments = computed(() => this.written() ?? this.own()?.comments ?? '');
  protected readonly errors = signal<Record<string, string>>({});
  protected readonly saving = signal(false);
  protected readonly message = signal('');
  protected readonly error = signal('');
  protected readonly others = computed(() => (['company', 'faculty'] as const).map((type) => {
    const e = this.intern.value()?.evaluations[type];
    return { label: type === 'company' ? 'Company' : 'Faculty supervisor', done: !!e?.submitted, text: e?.submitted ? `${e.total} / ${e.max}` : 'Waiting' };
  }));

  private readonly chosen = signal<string | null>(null);
  /** The work in the preview: what was clicked, or else the final report, or else the first thing that was submitted. */
  protected readonly shown = computed(() => {
    const i = this.intern.value();
    const work = [...(i?.documents ?? []), ...(i?.logs ?? [])].filter(submitted);
    return work.find((item) => titleOf(item) === this.chosen()) ?? work.find((item) => 'type' in item && item.type === 'finalReport') ?? work[0];
  });

  ngOnInit(): void { this.intern.load(); }

  protected show(item: WeeklyLog | WorkDocument): void {
    this.chosen.set(titleOf(item));
    document.getElementById('preview')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected enter(key: string, value: string): void {
    this.changed.update((scores) => ({ ...scores, [key]: value === '' ? null : Number(value) }));
    this.error.set('');
    this.errors.update((errors) => ({ ...errors, [`scores.${key}`]: '' }));
  }

  /** What was submitted for one line of the form. */
  protected about(key: string): string {
    const i = this.intern.value()!;
    const reports = i.documents.filter((d) => d.type === 'progress');
    const logs = `${logsDone(i)} of ${i.logs.length} logs`;
    if (key === 'weeklyLogs') return logs;
    if (key === 'logsAndProgress') return `${logs}, ${reports.filter(submitted).length} of ${reports.length} reports`;
    const document = i.documents.find((d) => d.type === key)!;
    return submitted(document) ? (document.late ? checkBadge(document).text : 'Submitted on time') : 'Not submitted, so the mark must be 0';
  }

  protected submit(): void {
    this.confirm.ask({ title: `Submit ${this.total()} marks?`, text: ['You cannot change them after submitting.'], confirm: 'Submit' })
      .subscribe(() => this.save(false));
  }

  protected save(draft: boolean): void {
    this.start();
    this.placements.saveEvaluation(this.id(), { scores: this.scores(), comments: this.comments(), draft }).subscribe({
      next: (internship) => this.done(internship, draft ? 'The draft was saved.' : 'The marks were submitted.'),
      error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); this.errors.set(error.fields); }
    });
  }

  protected remind(): void {
    this.start();
    this.placements.remindCompany(this.id()).subscribe({
      next: (internship) => this.done(internship, 'The company was reminded by email.'),
      error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); }
    });
  }

  private start(): void {
    this.saving.set(true);
    this.message.set('');
    this.error.set('');
    this.errors.set({});
  }

  private done(internship: NonNullable<ReturnType<typeof this.intern.value>>, message: string): void {
    this.saving.set(false);
    this.intern.value.set(internship);
    this.message.set(message);
  }
}
