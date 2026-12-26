import { Component, OnInit, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { CATEGORIES, MODES, Vacancy } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { ConfirmService } from '../shared/confirm-dialog';
import { today } from '../shared/day';
import { Field, InputDirective } from '../shared/field';
import { fixFieldsText, listRequired, showServerErrors, splitList } from '../shared/form-errors';
import { ListState } from '../shared/list-state';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { StatusBadge } from '../shared/status-badge';

/** Posts a new vacancy, or edits one when the address has an id. */
@Component({
  imports: [ReactiveFormsModule, RouterLink, Field, InputDirective, ListState, PageHeader, Panel, StatusBadge],
  template: `
    <app-page-header [heading]="vacancy()?.title ?? 'Post a vacancy'" backLink="/recruiter/vacancies" backText="Vacancies"
      [intro]="isNew() ? 'Students see it as soon as you post it.' : ''">
      @if (vacancy(); as v) { <app-status-badge [status]="v.shownStatus" /> }
    </app-page-header>
    <app-list-state [loading]="loading()" [error]="loadError()" (retry)="load()" />
    @if (!id() || vacancy()) {
      @if (saved()) { <div class="notice good" role="status">Your changes were saved.</div> }
      @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
      @if (locked()) { <div class="notice">Students have applied, so only the description, deadline and seats can change.</div> }
      <div class="with-side">
        <form class="stack-wide" [formGroup]="form" (ngSubmit)="save(isNew() ? 'Open' : vacancy()!.status)" novalidate>
          <app-panel heading="The role">
            <div class="stack" style="gap: 18px">
              <app-field label="Title" [messages]="{ required: 'Enter a title.' }"><input appInput maxlength="100" formControlName="title" /></app-field>
              <app-field label="Category" [messages]="{ required: 'Choose a category.' }">
                <select appInput formControlName="category"><option value="" disabled>Choose a category</option>@for (c of categories; track c) { <option>{{ c }}</option> }</select>
              </app-field>
              <app-field label="What will the intern do?" [messages]="{ required: 'Describe the work.' }"><textarea appInput rows="4" maxlength="4000" formControlName="description"></textarea></app-field>
              <app-field label="Required skills" hint="Separate each one with a comma." [messages]="{ required: 'Enter at least one skill.' }"><input appInput formControlName="requiredSkills" autocomplete="off" /></app-field>
            </div>
          </app-panel>
          <app-panel heading="Places and dates">
            <div class="stack">
              <div class="three" style="gap: 16px">
                <app-field label="Mode"><select appInput formControlName="mode">@for (m of modes; track m) { <option>{{ m }}</option> }</select></app-field>
                <app-field label="Seats" [messages]="{ required: 'Enter the seats.' }"><input appInput type="number" [min]="vacancy()?.filledSeats || 1" max="50" formControlName="seats" /></app-field>
                <app-field label="Apply by" [messages]="{ required: 'Choose a date.' }"><input appInput type="date" [min]="today" formControlName="deadline" /></app-field>
              </div>
              @if (vacancy()?.filledSeats; as filled) { <p class="small">{{ filled }} {{ filled === 1 ? 'seat is' : 'seats are' }} already filled, so you cannot go below {{ filled }}.</p> }
              @if (isNew()) {
                <div>
                  <label class="choice"><input type="checkbox" formControlName="technicalWork" />This is technical work, with no clerical, writing or customer support tasks</label>
                  @if (form.controls.technicalWork.touched && form.controls.technicalWork.invalid) { <div class="field-error">Confirm that this is technical work.</div> }
                </div>
                <div class="row">
                  <button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Post vacancy' }}</button>
                  <button class="btn btn-outline" type="button" [disabled]="saving()" (click)="save('Draft')">Save draft</button>
                  @if (vacancy()) { <button class="link" type="button" (click)="remove()">Delete draft</button> }
                </div>
              } @else {
                <div class="row">
                  <button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save changes' }}</button>
                  @if (vacancy()!.status === 'Open') {
                    <button class="btn btn-outline" type="button" [disabled]="saving()" (click)="save('Closed')">Close vacancy</button>
                  } @else {
                    <button class="btn btn-outline" type="button" [disabled]="saving()" (click)="save('Open')">Open again</button>
                  }
                  @if (vacancy()!.applicants) { <a class="link" routerLink="/recruiter/applicants" [queryParams]="{ vacancy: id() }">See applicants</a> }
                </div>
              }
            </div>
          </app-panel>
        </form>
        <app-panel heading="Not allowed">
          <p class="muted">The university does not accept content writing, data entry, customer support, translation, graphic design, video editing or clerical work.</p>
        </app-panel>
      </div>
    }
  `
})
export class VacancyForm implements OnInit {
  private readonly placements = inject(PlacementService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);
  readonly id = input<string>();
  protected readonly categories = CATEGORIES;
  protected readonly modes = MODES;
  protected readonly today = today();
  protected readonly vacancy = signal<Vacancy | null>(null);
  protected readonly loading = signal(false);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({
    title: ['', Validators.required], category: ['', Validators.required], description: ['', Validators.required],
    requiredSkills: ['', listRequired], mode: 'On-site' as string,
    seats: [1, [Validators.required, Validators.min(1), Validators.max(50)]], deadline: ['', Validators.required],
    technicalWork: [false, Validators.requiredTrue]
  });

  ngOnInit(): void { if (this.id()) this.load(); }

  /** Not posted yet: a new vacancy or a draft. */
  protected isNew(): boolean { return !this.vacancy() || this.vacancy()!.status === 'Draft'; }
  protected locked(): boolean { return !!this.vacancy()?.applicants; }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.placements.vacancy(this.id()!).subscribe({
      next: (vacancy) => { this.loading.set(false); this.show(vacancy); },
      error: (error: ApiError) => { this.loading.set(false); this.loadError.set(error.message); }
    });
  }

  private show(vacancy: Vacancy): void {
    this.vacancy.set(vacancy);
    const { title, category, description, mode, seats, deadline, requiredSkills } = vacancy;
    this.form.reset({
      title, category: category ?? '', description: description ?? '', mode: mode ?? 'On-site', seats, deadline: deadline ?? '',
      requiredSkills: requiredSkills.join(', '), technicalWork: vacancy.status !== 'Draft'
    });
    for (const name of ['title', 'category', 'mode', 'requiredSkills'] as const) {
      if (this.locked()) this.form.controls[name].disable();
    }
  }

  protected save(status: 'Draft' | 'Open' | 'Closed'): void {
    if (this.saving()) return;
    if (status === 'Draft') this.form.controls.title.markAsTouched(); // A draft needs only a title.
    else this.form.markAllAsTouched();
    const invalid = status === 'Draft' ? this.form.controls.title.invalid : this.form.invalid;
    this.error.set(invalid ? (status === 'Draft' ? 'Enter a title to save a draft.' : fixFieldsText(this.form)) : '');
    if (invalid) return;
    this.saving.set(true);
    this.saved.set(false);
    const values = this.form.getRawValue();
    const applicants = this.vacancy()?.applicants;
    this.placements.saveVacancy(this.id(), { ...values, status, requiredSkills: splitList(values.requiredSkills) }).subscribe({
      next: (vacancy) => {
        if (this.isNew()) return void this.router.navigateByUrl('/recruiter/vacancies');
        this.saving.set(false);
        this.saved.set(true);
        this.show({ ...vacancy, applicants });
      },
      error: (error: ApiError) => {
        this.saving.set(false);
        this.error.set(error.message);
        showServerErrors(this.form, error);
      }
    });
  }

  protected remove(): void {
    this.confirm.ask({ title: 'Delete this draft?', text: ['You cannot undo this.'], confirm: 'Delete draft', danger: true }).subscribe(() =>
      this.placements.deleteVacancy(this.id()!).subscribe({
        next: () => this.router.navigateByUrl('/recruiter/vacancies'),
        error: (error: ApiError) => this.error.set(error.message)
      }));
  }
}
