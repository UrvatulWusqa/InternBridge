import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormControl, FormRecord, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiError } from '../core/api.service';
import { DocumentType, Internship } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { DayPipe } from '../shared/day';
import { Field, InputDirective } from '../shared/field';
import { fixFieldsText, showServerErrors } from '../shared/form-errors';
import { ListState } from '../shared/list-state';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { ACTIVITIES, documentSections, submitted } from '../shared/work';

/** One form for the proposal, the progress reports and the reflective summary. Their fields are listed in shared/work.ts. */
@Component({
  imports: [ReactiveFormsModule, DayPipe, Field, InputDirective, ListState, PageHeader, Panel],
  template: `
    <app-page-header [heading]="document()?.title ?? 'Document'" backLink="/student/documents" backText="Documents"
      [intro]="document() ? 'Due ' + (document()!.due | day: 'd MMMM y') + '.' + (type() === 'proposal' ? ' Complete it with your site supervisor.' : '') : ''" />
    <app-list-state [loading]="loading()" [error]="loadError()" (retry)="load()" />
    @if (document(); as d) {
      @if (!d.editable) { <div class="notice warn">You cannot change this document now.</div> }
      @else {
        @if (d.review?.decision === 'Changes asked') { <div class="notice warn"><strong>Your supervisor asked for changes.</strong><div class="text">{{ d.review!.comment }}</div></div> }
        @if (saved()) { <div class="notice good" role="status">The draft was saved.</div> }
        @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
        <form class="stack-wide" [formGroup]="form" (ngSubmit)="save(false)" novalidate>
          @for (section of sections(); track section.heading; let last = $last) {
            <app-panel [heading]="section.heading">
              <div class="stack" style="gap: 18px">
                <div class="two">
                  @for (f of section.fields; track f.key) {
                    @if (f.kind === 'activities') {
                      <fieldset class="wide">
                        <legend>{{ f.label }}</legend>
                        <div class="activities">
                          @for (a of activities; track a) { <label class="choice"><input type="checkbox" [checked]="chosen().includes(a)" (change)="toggle(a)" />{{ a }}</label> }
                        </div>
                        @if (tried() && !chosen().length) { <div class="field-error">Choose at least one activity.</div> }
                      </fieldset>
                    } @else {
                      <app-field [class.wide]="f.kind !== 'short'" [label]="f.label" [hint]="f.hint ?? ''" [messages]="{ required: 'Fill this in.' }">
                        @if (f.kind === 'short') { <input appInput [formControlName]="f.key" maxlength="4000" /> }
                        @else { <textarea appInput rows="3" [formControlName]="f.key" maxlength="4000"></textarea> }
                      </app-field>
                    }
                  }
                </div>
                @if (last) {
                  @if (type() === 'proposal') { <p class="small">Organization, mode and supervisor details are filled in from your placement.</p> }
                  <div class="row">
                    <button class="btn" type="submit" [disabled]="saving()">{{ type() === 'proposal' ? 'Submit proposal' : 'Submit' }}</button>
                    @if (!submitted(d)) { <button class="btn btn-outline" type="button" [disabled]="saving()" (click)="save(true)">Save draft</button> }
                  </div>
                }
              </div>
            </app-panel>
          }
        </form>
      }
    }
  `,
  styles: `
    .wide { grid-column: 1 / -1; }
    fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
    legend { font-weight: 600; padding: 0; }
    .activities { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0 16px; }
  `
})
export class DocumentForm implements OnInit {
  private readonly placements = inject(PlacementService);
  private readonly router = inject(Router);
  /** Both come from the address, such as documents/progress/2. */
  readonly type = input.required<string>();
  readonly number = input.required<string>();
  protected readonly activities = ACTIVITIES;
  protected readonly submitted = submitted;
  private readonly internship = signal<Internship | null>(null);
  protected readonly document = computed(() =>
    this.internship()?.documents.find((d) => d.type === this.type() && d.number === Number(this.number()) && d.type !== 'finalReport'));
  protected readonly sections = computed(() => documentSections[this.type() as Exclude<DocumentType, 'finalReport'>] ?? []);
  protected readonly loading = signal(false);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly tried = signal(false);
  protected readonly error = signal('');
  protected readonly chosen = signal<string[]>([]);
  protected readonly form = new FormRecord<FormControl<string>>({});

  ngOnInit(): void { this.load(); }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.placements.myInternship().subscribe({
      next: (internship) => {
        this.loading.set(false);
        this.internship.set(internship);
        if (!this.document()) return this.loadError.set('This document was not found.');
        const content = this.document()!.content ?? {};
        for (const field of this.sections().flatMap((s) => s.fields)) {
          if (field.kind === 'activities') this.chosen.set((content[field.key] as string[]) ?? []);
          else this.form.setControl(field.key, new FormControl((content[field.key] as string) ?? '', { nonNullable: true, validators: field.optional ? [] : [Validators.required] }));
        }
      },
      error: (error: ApiError) => { this.loading.set(false); this.loadError.set(error.message); }
    });
  }

  protected toggle(activity: string): void {
    this.chosen.update((all) => (all.includes(activity) ? all.filter((a) => a !== activity) : [...all, activity]));
  }

  protected save(draft: boolean): void {
    const isProposal = this.type() === 'proposal';
    this.saved.set(false);
    if (!draft) {
      this.tried.set(true);
      this.form.markAllAsTouched();
      this.error.set(fixFieldsText(this.form));
      if (this.form.invalid || (isProposal && !this.chosen().length)) return;
    }
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    const content = { ...this.form.getRawValue(), ...(isProposal && { activities: this.chosen() }) };
    this.placements.saveDocument(this.internship()!.id, { type: this.type(), number: Number(this.number()), draft, content }).subscribe({
      next: (internship) => {
        this.saving.set(false);
        if (!draft) return void this.router.navigateByUrl('/student/documents');
        this.internship.set(internship);
        this.saved.set(true);
      },
      error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); showServerErrors(this.form, error, 'content.'); }
    });
  }
}
