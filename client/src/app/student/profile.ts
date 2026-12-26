import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable, of, switchMap } from 'rxjs';
import { ApiError } from '../core/api.service';
import { FileService } from '../core/file.service';
import { CATEGORIES, StudentDetails } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { Field, InputDirective } from '../shared/field';
import { FileUpload } from '../shared/file-upload';
import { listRequired, showServerErrors, splitList } from '../shared/form-errors';
import { ListState } from '../shared/list-state';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';

@Component({
  imports: [ReactiveFormsModule, Field, FileUpload, InputDirective, ListState, PageHeader, Panel],
  template: `
    <app-page-header heading="Profile" intro="Companies see this when you apply." />
    <app-list-state [loading]="loading()" [error]="loadError()" (retry)="load()" />
    @if (profile(); as p) {
      @if (saved()) { <div class="notice good" role="status">Your profile was saved.</div> }
      @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
      <div class="with-side" style="--side: 320px">
        <app-panel heading="Skills and preferences">
          <form class="stack" style="gap: 18px" [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <app-field label="Preferred field" [messages]="{ required: 'Choose a field.' }">
              <select appInput formControlName="preferredField">
                <option value="" disabled>Choose a field</option>
                @for (c of categories; track c) { <option>{{ c }}</option> }
              </select>
            </app-field>
            <app-field label="Skills" hint="Companies look for these. Separate each one with a comma." [messages]="{ required: 'Enter at least one skill.' }">
              <input appInput formControlName="skills" autocomplete="off" />
            </app-field>
            <app-field label="Contact number" [messages]="{ required: 'Enter your phone number.' }"><input appInput type="tel" formControlName="contact" autocomplete="tel" /></app-field>
            @if (p.cvFile) {
              <div class="stack" style="gap: 6px">
                <strong>CV</strong>
                <div class="row" style="gap: 16px">
                  <button class="link" type="button" (click)="open(p)">{{ p.cvName }}</button>
                  <app-file-upload [compact]="true" label="Replace your CV" formControlName="cv" />
                </div>
                <div class="small">PDF, up to 10 MB</div>
              </div>
            } @else {
              <app-file-upload label="CV" requiredText="Choose your CV as a PDF." formControlName="cv" />
            }
            <div class="row"><button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save profile' }}</button></div>
          </form>
        </app-panel>
        <app-panel heading="From the student list">
          <div class="stack">
            <dl class="facts single">
              <div><dt>Name</dt><dd>{{ p.name }}</dd></div>
              <div><dt>Registration number</dt><dd>{{ p.registrationNo }}</dd></div>
              <div><dt>Program</dt><dd>{{ p.program }}</dd></div>
              <div><dt>Completed semesters</dt><dd>{{ p.completedSemesters }}</dd></div>
              <div><dt>CGPA</dt><dd>{{ p.cgpa }}</dd></div>
            </dl>
            <p class="small">Something wrong? Contact the Internship Office.</p>
          </div>
        </app-panel>
      </div>
    }
  `
})
export class StudentProfile implements OnInit {
  private readonly placements = inject(PlacementService);
  private readonly files = inject(FileService);
  protected readonly categories = CATEGORIES;
  protected readonly profile = signal<StudentDetails | null>(null);
  protected readonly loading = signal(false);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({
    preferredField: ['', Validators.required],
    skills: ['', listRequired],
    contact: ['', Validators.required],
    cv: new FormControl<File | null>(null)
  });

  ngOnInit(): void { this.load(); }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.placements.profile().subscribe({
      next: (profile) => { this.loading.set(false); this.show(profile); },
      error: (error: ApiError) => { this.loading.set(false); this.loadError.set(error.message); }
    });
  }

  private show(profile: StudentDetails): void {
    this.profile.set(profile);
    this.form.controls.cv.setValidators(profile.cvFile ? null : Validators.required);
    this.form.reset({ preferredField: profile.preferredField ?? '', skills: profile.skills.join(', '), contact: profile.contact ?? '', cv: null });
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.saved.set(false);
    this.error.set('');
    const { cv, skills, ...rest } = this.form.getRawValue();
    const upload: Observable<unknown> = cv ? this.placements.uploadCv(cv) : of(null);
    upload.pipe(switchMap(() => this.placements.saveProfile({ ...rest, skills: splitList(skills) }))).subscribe({
      next: (profile) => { this.saving.set(false); this.saved.set(true); this.show(profile); },
      error: (error: ApiError) => {
        this.saving.set(false);
        this.error.set(error.message);
        showServerErrors(this.form, error);
      }
    });
  }

  protected open(profile: StudentDetails): void {
    this.files.open(profile.cvFile!, profile.cvName ?? 'cv.pdf').subscribe({ error: (error: ApiError) => this.error.set(error.message) });
  }
}
