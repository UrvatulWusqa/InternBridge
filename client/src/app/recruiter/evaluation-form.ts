import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiError } from '../core/api.service';
import { PlacementService } from '../core/placement.service';
import { ConfirmService } from '../shared/confirm-dialog';
import { DayPipe } from '../shared/day';
import { Field, InputDirective } from '../shared/field';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { WorkViewer } from '../shared/work-dialog';
import { WorkList } from '../shared/work-list';

const CRITERIA = [
  { key: 'punctuality', label: 'Punctuality and attendance' },
  { key: 'theoryToPractice', label: 'Ability to link theory to practice' },
  { key: 'criticalThinking', label: 'Critical thinking and problem-solving' },
  { key: 'technicalKnowledge', label: 'Technical knowledge' },
  { key: 'creativity', label: 'Creativity and conceptual ability' },
  { key: 'adaptability', label: 'Ability to adapt to a variety of tasks' },
  { key: 'timeManagement', label: 'Time management and deadlines' },
  { key: 'professionalism', label: 'Professional behaviour' },
  { key: 'assignments', label: 'Effective performance of assignments' },
  { key: 'communication', label: 'Oral and written communication' }
];
const RATINGS = [{ value: 4, label: 'Excellent' }, { value: 3, label: 'Very good' }, { value: 2, label: 'Satisfactory' }, { value: 1, label: 'Unsatisfactory' }];

@Component({
  imports: [DayPipe, Field, InputDirective, ListState, PageHeader, Panel, WorkList],
  template: `
    <app-page-header [heading]="'Evaluation: ' + (intern.value()?.student?.name ?? '')" backLink="/recruiter/interns" backText="Interns"
      [intro]="intern.value() ? intern.value()!.student.registrationNo + ' · ' + (intern.value()!.startDate | day: 'd MMMM y') + ' to ' + (intern.value()!.endDate | day: 'd MMMM y') : ''" />
    <app-list-state [loading]="intern.loading()" [error]="intern.error()" (retry)="load()" />
    @if (intern.value(); as i) {
      @if (i.evaluations.company?.submitted) { <div class="notice good" role="status">This evaluation was submitted. It cannot change.</div> }
      @else if (!open()) { <div class="notice warn">You can evaluate this intern once the internship has ended.</div> }
      @if (saved()) { <div class="notice good" role="status">The draft was saved.</div> }
      <app-panel heading="Submitted work"><app-work-list [internship]="i" (opened)="viewer.open($event)" /></app-panel>
      <app-panel [flush]="true">
        <table class="table">
          <thead><tr><th>Criterion</th>@for (r of ratings; track r.value) { <th style="width: 14%"><div>{{ r.label }}</div>{{ r.value }}</th> }</tr></thead>
          <tbody>
            @for (c of criteria; track c.key) {
              <tr>
                <th scope="row">{{ c.label }}@if (tried() && !scores()[c.key]) { <div class="field-error">Choose a rating</div> }</th>
                @for (r of ratings; track r.value) {
                  <td [attr.data-label]="r.label"><input class="rating" type="radio" [name]="c.key" [disabled]="!open()" [checked]="scores()[c.key] === r.value" (change)="rate(c.key, r.value)" [attr.aria-label]="c.label + ': ' + r.label" /></td>
                }
              </tr>
            }
          </tbody>
        </table>
      </app-panel>
      <app-panel>
        <div class="stack" style="gap: 18px">
          <div class="row between"><strong>Total</strong><span class="count">{{ total() }} / 40</span></div>
          <app-field label="Comments" hint="The student sees them with the result.">
            <textarea appInput rows="3" maxlength="2000" #box [value]="comments()" [disabled]="!open()" (input)="comments.set(box.value)"></textarea>
          </app-field>
          @if (open()) {
            <div>
              <label class="choice"><input type="checkbox" [checked]="confirmed()" (change)="confirmed.set(!confirmed())" />I confirm this evaluation as {{ i.siteSupervisor.name }}{{ i.siteSupervisor.designation ? ', ' + i.siteSupervisor.designation : '' }}</label>
              @if (tried() && !confirmed()) { <div class="field-error">Confirm this evaluation.</div> }
            </div>
            <p class="small">You cannot change the marks after submitting.</p>
            @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
            <div class="row">
              <button class="btn" type="button" [disabled]="saving()" (click)="submit()">Submit evaluation</button>
              <button class="btn btn-outline" type="button" [disabled]="saving()" (click)="save(true)">Save draft</button>
            </div>
          }
        </div>
      </app-panel>
    }
  `,
  styles: `
    .rating { width: 22px; height: 22px; accent-color: var(--primary); }
    /* Phones: the ratings are below the criterion, two in a row, with their names. */
    @media (max-width: 767px) {
      tbody tr { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 12px; }
      tbody th { grid-column: 1 / -1; }
      td, td[data-label] { min-height: 44px; display: flex; flex-direction: row-reverse; align-items: center; justify-content: flex-end; gap: 10px; }
    }
  `
})
export class EvaluationForm implements OnInit {
  private readonly placements = inject(PlacementService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);
  protected readonly viewer = inject(WorkViewer);
  readonly id = input.required<string>();
  protected readonly criteria = CRITERIA;
  protected readonly ratings = RATINGS;
  protected readonly intern = new Loader(() => this.placements.internship(this.id()));
  protected readonly open = computed(() => !!this.intern.value()?.evaluations.company?.open);
  // Changes made here win over the draft that was loaded.
  private readonly changed = signal<Record<string, number>>({});
  protected readonly scores = computed<Record<string, number>>(() => ({ ...this.intern.value()?.evaluations.company?.scores, ...this.changed() }));
  protected readonly total = computed(() => Object.values(this.scores()).reduce((sum, score) => sum + score, 0));
  private readonly written = signal<string | null>(null);
  protected readonly comments = Object.assign(computed(() => this.written() ?? this.intern.value()?.evaluations.company?.comments ?? ''),
    { set: (text: string) => this.written.set(text) });
  protected readonly confirmed = signal(false);
  protected readonly tried = signal(false);
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal('');

  ngOnInit(): void { this.load(); }
  protected load(): void { this.intern.load(); }
  protected rate(key: string, value: number): void { this.changed.update((scores) => ({ ...scores, [key]: value })); }

  protected submit(): void {
    this.tried.set(true);
    const missing = CRITERIA.filter((c) => !this.scores()[c.key]).length;
    this.error.set(missing ? `Choose a rating for ${missing} more ${missing === 1 ? 'criterion' : 'criteria'}.` : '');
    if (missing || !this.confirmed()) return;
    this.confirm.ask({ title: `Submit ${this.total()} of 40 marks?`, text: ['You cannot change the marks after submitting.'], confirm: 'Submit marks' })
      .subscribe(() => this.save(false));
  }

  protected save(draft: boolean): void {
    this.saving.set(true);
    this.saved.set(false);
    this.error.set('');
    this.placements.saveEvaluation(this.id(), { scores: this.scores(), comments: this.comments(), draft, confirmed: this.confirmed() }).subscribe({
      next: () => {
        this.saving.set(false);
        if (draft) this.saved.set(true);
        else this.router.navigateByUrl('/recruiter/interns');
      },
      error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); }
    });
  }
}
