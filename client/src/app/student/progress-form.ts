import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormControl, FormRecord, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiError } from '../core/api.service';
import { Internship } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { DayPipe } from '../shared/day';
import { Field, InputDirective } from '../shared/field';
import { fixFieldsText, showServerErrors } from '../shared/form-errors';
import { ListState } from '../shared/list-state';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { progressFields, submitted } from '../shared/work';

/** A progress report. The university has no template for it, so it is written online. */
@Component({
  imports: [ReactiveFormsModule, DayPipe, Field, InputDirective, ListState, PageHeader, Panel],
  template: `
    <app-page-header [heading]="document()?.title ?? 'Document'" backLink="/student/documents" backText="Documents"
      [intro]="document() ? 'Due ' + (document()!.due | day: 'd MMMM y') + '.' : ''" />
    <app-list-state [loading]="loading()" [error]="loadError()" (retry)="load()" />
    @if (document(); as d) {
      @if (!d.editable) { <div class="notice warn">You cannot change this document now.</div> }
      @else {
        @if (d.review?.decision === 'Changes asked') { <div class="notice warn"><strong>Your supervisor asked for changes.</strong><div class="text">{{ d.review!.comment }}</div></div> }
        @if (saved()) { <div class="notice good" role="status">The draft was saved.</div> }
        @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
        <form class="stack-wide" [formGroup]="form" (ngSubmit)="save(false)" novalidate>
          <app-panel heading="Your progress">
            <div class="stack" style="gap: 18px">
              @for (f of fields; track f.key) {
                <app-field [label]="f.label" [messages]="{ required: 'Fill this in.' }"><textarea appInput rows="3" [formControlName]="f.key" maxlength="4000"></textarea></app-field>
              }
              <div class="row">
                <button class="btn" type="submit" [disabled]="saving()">Submit</button>
                @if (!submitted(d)) { <button class="btn btn-outline" type="button" [disabled]="saving()" (click)="save(true)">Save draft</button> }
              </div>
            </div>
          </app-panel>
        </form>
      }
    }
  `
})
export class ProgressForm implements OnInit {
  private readonly placements = inject(PlacementService);
  private readonly router = inject(Router);
  /** From the address, such as documents/progress/2. */
  readonly number = input.required<string>();
  protected readonly fields = progressFields;
  protected readonly submitted = submitted;
  private readonly internship = signal<Internship | null>(null);
  protected readonly document = computed(() =>
    this.internship()?.documents.find((d) => d.type === 'progress' && d.number === Number(this.number())));
  protected readonly loading = signal(false);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal('');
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
        for (const { key } of progressFields) {
          this.form.setControl(key, new FormControl((content[key] as string) ?? '', { nonNullable: true, validators: Validators.required }));
        }
      },
      error: (error: ApiError) => { this.loading.set(false); this.loadError.set(error.message); }
    });
  }

  protected save(draft: boolean): void {
    this.saved.set(false);
    if (!draft) {
      this.form.markAllAsTouched();
      this.error.set(fixFieldsText(this.form));
      if (this.form.invalid) return;
    }
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.placements.saveProgress(this.internship()!.id, { type: 'progress', number: Number(this.number()), draft, content: this.form.getRawValue() }).subscribe({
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
