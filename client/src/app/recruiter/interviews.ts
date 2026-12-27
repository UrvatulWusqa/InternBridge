import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ApiError } from '../core/api.service';
import { ExtrasService } from '../core/extras.service';
import { Interview } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { ConfirmService } from '../shared/confirm-dialog';
import { DayPipe, TimePipe, today } from '../shared/day';
import { Field, InputDirective } from '../shared/field';
import { showServerErrors } from '../shared/form-errors';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';

@Component({
  imports: [ReactiveFormsModule, DayPipe, TimePipe, Field, InputDirective, ListState, PageHeader, Panel],
  template: `
    <app-page-header heading="Interviews" intro="All times are in Pakistan time." />
    <app-list-state [loading]="!data.value() && data.loading()" [error]="data.error()" (retry)="data.load()" />
    @if (data.value(); as d) {
      @if (message()) { <div class="notice good" role="status">{{ message() }}</div> }
      @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
      <div class="with-side" style="--side: 340px">
        <app-panel [heading]="moving() ? 'Move the interview with ' + moving()!.student?.name : 'Schedule an interview'">
          @if (!moving() && !applicants().length) {
            <p class="muted">No applicant needs an interview now. Shortlist someone first.</p>
          } @else {
            <form class="stack" style="gap: 18px" [formGroup]="form" (ngSubmit)="save()" novalidate>
              @if (!moving()) {
                <app-field label="Applicant" [messages]="{ required: 'Choose an applicant.' }">
                  <select appInput formControlName="application">
                    <option value="" disabled>Choose an applicant</option>
                    @for (a of applicants(); track a.id) { <option [value]="a.id">{{ a.student?.name }}, {{ a.vacancy.title }}</option> }
                  </select>
                </app-field>
              }
              <app-field label="Date" [messages]="{ required: 'Choose a date.' }"><input appInput type="date" [min]="today" formControlName="date" /></app-field>
              <div class="two">
                <app-field label="Starts" [messages]="{ required: 'Choose a time.' }"><input appInput type="time" formControlName="start" /></app-field>
                <app-field label="Ends" [messages]="{ required: 'Choose a time.' }"><input appInput type="time" formControlName="end" /></app-field>
              </div>
              <app-field label="Mode"><select appInput formControlName="mode" (change)="form.controls.locationOrLink.reset()"><option>Video call</option><option>In person</option></select></app-field>
              @let video = form.controls.mode.value === 'Video call';
              <app-field [label]="video ? 'Meeting link' : 'Address'" [messages]="{ required: video ? 'Enter the meeting link.' : 'Enter the address.' }"
                [hint]="video ? 'From Google Meet, Zoom, Microsoft Teams or Webex.' : 'Building, street or area, and city, such as Office 4, Blue Area, Islamabad.'">
                <input appInput maxlength="1000" formControlName="locationOrLink" />
              </app-field>
              @if (checkLink(); as link) {
                <a class="link" style="align-self: flex-start" target="_blank" rel="noopener noreferrer" [href]="link">{{ video ? 'Test the link in a new tab' : 'Check the address on Google Maps' }}</a>
              }
              <div class="row">
                <button class="btn" type="submit" [disabled]="saving()">{{ moving() ? 'Save new time' : 'Schedule interview' }}</button>
                @if (moving()) { <button class="btn btn-outline" type="button" (click)="reset()">Keep the old time</button> }
              </div>
            </form>
          }
        </app-panel>
        <app-panel heading="Coming up">
          <ul>
            @for (i of d.interviews; track i.id) {
              <li>
                <strong>{{ i.date | day: 'EEEE, d MMMM' }}</strong>
                <div>{{ i.start | time }} to {{ i.end | time }}</div>
                <div>{{ i.student?.name }}, {{ i.mode.toLowerCase() }}</div>
                <div class="small">{{ i.vacancyTitle }}</div>
                <div class="row" style="gap: 0 16px">
                  <button class="link" type="button" [attr.aria-label]="'Move the interview with ' + i.student?.name" (click)="move(i)">Move</button>
                  <button class="link" type="button" [disabled]="saving()" [attr.aria-label]="'Cancel the interview with ' + i.student?.name" (click)="cancel(i)">Cancel</button>
                </div>
              </li>
            } @empty { <li class="muted">No interviews are planned.</li> }
          </ul>
        </app-panel>
      </div>
    }
  `,
  styles: `ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 16px; } li + li { border-top: 1px solid var(--line); padding-top: 16px; }`
})
export class Interviews implements OnInit {
  private readonly extras = inject(ExtrasService);
  private readonly placements = inject(PlacementService);
  private readonly confirm = inject(ConfirmService);
  /** From ?application= in the address. */
  readonly application = input<string>();
  protected readonly today = today();
  protected readonly data = new Loader(() => forkJoin({ interviews: this.extras.interviews(), applications: this.placements.applications() }));
  /** Everyone who can have an interview and has none planned. */
  protected readonly applicants = computed(() => {
    const planned = new Set(this.data.value()?.interviews.map((i) => i.application));
    return (this.data.value()?.applications ?? []).filter((a) => ['Shortlisted', 'Interview'].includes(a.status) && !planned.has(a.id));
  });
  protected readonly moving = signal<Interview | null>(null);
  protected readonly saving = signal(false);
  protected readonly message = signal('');
  protected readonly error = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({
    application: ['', Validators.required], date: ['', Validators.required], start: ['', Validators.required], end: ['', Validators.required],
    mode: 'Video call' as string, locationOrLink: ['', Validators.required]
  });

  ngOnInit(): void {
    this.form.controls.application.setValue(this.application() ?? '');
    this.data.load();
  }

  /** Opens what the company typed, so that a person can see whether it is right. The API checks only its form. */
  protected checkLink(): string {
    const { mode, locationOrLink } = this.form.getRawValue();
    const text = locationOrLink?.trim();
    if (!text) return '';
    if (mode === 'In person') return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(text)}`;
    const link = `https://${text.replace(/^https?:\/\//i, '')}`;
    return /^https:\/\/[\w-]+(\.[\w-]+)+\/\S+$/.test(link) ? link : '';
  }

  protected move(interview: Interview): void {
    const { application, date, start, end, mode, locationOrLink } = interview;
    this.message.set('');
    this.error.set('');
    this.moving.set(interview);
    this.form.reset({ application, date, start, end, mode, locationOrLink });
    window.scrollTo({ top: 0 });
  }

  protected reset(): void {
    this.moving.set(null);
    this.error.set('');
    this.form.reset();
  }

  protected save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    const moving = this.moving();
    const { application, ...details } = this.form.getRawValue();
    this.start();
    this.extras.saveInterview(moving?.id, moving ? details : { application, ...details }).subscribe({
      next: (interview) => this.done(`The interview with ${interview.student?.name} was ${moving ? 'moved' : 'scheduled'}. The student was told by email.`),
      error: (error: ApiError) => { this.saving.set(false); this.error.set(`${error.message}.`); showServerErrors(this.form, error); }
    });
  }

  protected cancel(interview: Interview): void {
    this.confirm.ask({
      title: `Cancel the interview with ${interview.student?.name}?`, text: ['The student will be told by email.'], confirm: 'Cancel interview', danger: true
    }).subscribe(() => {
      this.start();
      this.extras.cancelInterview(interview.id).subscribe({
        next: () => this.done(`The interview with ${interview.student?.name} was cancelled.`),
        error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); }
      });
    });
  }

  private start(): void {
    this.saving.set(true);
    this.message.set('');
    this.error.set('');
  }

  private done(message: string): void {
    this.saving.set(false);
    this.reset();
    this.message.set(message);
    this.data.load();
  }
}
