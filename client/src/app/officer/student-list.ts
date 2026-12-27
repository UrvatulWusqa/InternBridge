import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatPaginatorModule } from '@angular/material/paginator';
import { Subject, catchError, debounceTime, map, merge, of, switchMap, tap } from 'rxjs';
import { ApiError } from '../core/api.service';
import { saveAs } from '../core/file.service';
import { EligibleStudent, ImportResult, StudentPage } from '../core/models';
import { OfficerService } from '../core/officer.service';
import { Field, InputDirective } from '../shared/field';
import { FileUpload } from '../shared/file-upload';
import { ListState } from '../shared/list-state';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { StatusBadge } from '../shared/status-badge';

const EXAMPLE = 'Registration no.,Name,University email,Program,Completed semesters,CGPA\r\n' +
  'FA23-BCS-001,Example Student,FA23-BCS-001@isbstudent.comsats.edu.pk,BS Computer Science,6,3.2\r\n';

@Component({
  imports: [ReactiveFormsModule, MatPaginatorModule, Field, InputDirective, FileUpload, ListState, PageHeader, Panel, StatusBadge],
  template: `
    <app-page-header heading="Student list" intro="Only students on this list can sign up." />
    <div class="with-side">
      @if (result(); as r) {
        <app-panel [heading]="'Import results: ' + importedName()">
          <div class="stack" role="status">
            <div class="row">
              <app-status-badge [status]="r.added + ' added'" tone="good" />
              <app-status-badge [status]="r.updated + ' updated'" tone="info" />
              @if (r.skipped) { <app-status-badge [status]="r.skipped + (r.skipped === 1 ? ' needs fixing' : ' need fixing')" tone="bad" /> }
            </div>
            @if (r.problems.length || r.warnings.length) {
              <table class="table">
                <thead><tr><th style="width: 12%">Row</th><th style="width: 30%">Registration no.</th><th>Problem</th></tr></thead>
                <tbody>
                  @for (row of r.problems; track row.line) {
                    <tr><th data-label="Row" scope="row">{{ row.line }}</th><td data-label="Registration no.">{{ row.registrationNo }}</td><td data-label="Problem">{{ sentence(row.message) }}</td></tr>
                  }
                  @for (row of r.warnings; track row.line) {
                    <tr><th data-label="Row" scope="row">{{ row.line }}</th><td data-label="Registration no.">{{ row.registrationNo }}</td><td data-label="Problem">{{ sentence(row.message) }}</td></tr>
                  }
                </tbody>
              </table>
            }
            <p class="small">{{ r.skipped ? 'Correct rows were imported. Fix the others in your file and import it again.' : 'Every row was imported.' }}</p>
            <div class="row"><button class="btn" type="button" (click)="result.set(null)">Import another file</button></div>
          </div>
        </app-panel>
      } @else {
        <app-panel heading="Import students">
          <form class="stack" (submit)="$event.preventDefault(); upload()">
            @if (importError()) { <div class="notice bad" role="alert"><strong>Nothing was imported.</strong> {{ importError() }}</div> }
            <app-file-upload label="Student list file" accept=".csv" requiredText="Choose a CSV file." [formControl]="file" />
            <p class="small">Students who are already on the list are updated.</p>
            <div class="row"><button class="btn" type="submit" [disabled]="importing()">{{ importing() ? 'Importing…' : 'Import students' }}</button></div>
          </form>
        </app-panel>
      }
      <app-panel heading="File format">
        <div class="stack">
          <p>A CSV file with these columns:</p>
          <ul><li>Registration number</li><li>Name</li><li>University email</li><li>Program</li><li>Completed semesters</li><li>CGPA</li></ul>
          <p class="small">The email must be the registration number at the university's domain, such as FA23-BCS-001&#64;isbstudent.comsats.edu.pk.</p>
          <button class="link" type="button" (click)="downloadExample()">Download example file</button>
        </div>
      </app-panel>
    </div>

    <app-panel heading="Students" [flush]="true">
      <app-field panelAction style="width: 260px; max-width: 100%" label="Find a student"><input appInput type="search" [formControl]="search" /></app-field>
      <app-list-state [loading]="loading()" [error]="error()" [empty]="!list()?.students?.length"
        [emptyText]="search.value ? 'No student matches this search.' : 'No students yet. Import the list above.'" (retry)="reload.next(1)" />
      @if (list(); as l) {
        @if (l.students.length) {
          <table class="table">
            <thead><tr><th style="width: 28%">Student</th><th style="width: 26%">Program</th><th class="number" style="width: 14%">Semesters</th>
              <th class="number" style="width: 12%">CGPA</th><th>Account</th></tr></thead>
            <tbody>
              @for (s of l.students; track s.id) {
                <tr>
                  <th scope="row"><div>{{ s.name }}</div><div class="sub">{{ s.registrationNo }}</div></th>
                  <td data-label="Program">{{ s.program }}</td><td data-label="Semesters" class="number">{{ s.completedSemesters }}</td><td data-label="CGPA" class="number">{{ s.cgpa }}</td>
                  <td data-label="Account"><app-status-badge [status]="account(s)" /></td>
                </tr>
              }
            </tbody>
          </table>
          @if (l.total > l.pageSize) {
            <mat-paginator [length]="l.total" [pageSize]="l.pageSize" [pageIndex]="l.page - 1" [hidePageSize]="true"
              (page)="reload.next($event.pageIndex + 1)" />
          }
        }
      }
    </app-panel>
  `,
  styles: `ul { padding-left: 20px; } mat-paginator { border-top: 1px solid var(--line); }`
})
export class StudentList implements OnInit {
  private readonly officer = inject(OfficerService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly file = new FormControl<File | null>(null, Validators.required);
  protected readonly search = new FormControl('', { nonNullable: true });
  protected readonly reload = new Subject<number>();
  protected readonly importing = signal(false);
  protected readonly importError = signal('');
  protected readonly importedName = signal('');
  protected readonly result = signal<ImportResult | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly list = signal<StudentPage | null>(null);

  ngOnInit(): void {
    // switchMap drops the reply to an older search when a newer one starts.
    merge(this.reload, this.search.valueChanges.pipe(debounceTime(300), map(() => 1))).pipe(
      tap(() => { this.loading.set(true); this.error.set(''); }),
      switchMap((page) => this.officer.students(this.search.value, page).pipe(
        catchError((error: ApiError) => { this.error.set(error.message); return of(null); })
      )),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe((list) => { this.loading.set(false); this.list.set(list); });
    this.reload.next(1);
  }

  /** The same limits as the API uses at sign-up: four semesters and a CGPA of 2.0. */
  protected account(student: EligibleStudent): string {
    if (student.hasAccount) return 'Signed up';
    return student.completedSemesters < 4 || student.cgpa < 2 ? 'Not eligible yet' : 'Not signed up';
  }

  protected sentence(message: string): string {
    return message.charAt(0).toUpperCase() + message.slice(1);
  }

  protected downloadExample(): void {
    const url = URL.createObjectURL(new Blob([EXAMPLE], { type: 'text/csv' }));
    saveAs(url, 'students-example.csv');
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  protected upload(): void {
    this.file.markAsTouched();
    if (!this.file.value || this.importing()) return;
    this.importing.set(true);
    this.importError.set('');
    this.importedName.set(this.file.value.name);
    this.officer.importStudents(this.file.value).subscribe({
      next: (result) => {
        this.importing.set(false);
        this.result.set(result);
        this.file.reset();
        this.reload.next(1);
      },
      error: (error: ApiError) => { this.importing.set(false); this.importError.set(error.message); }
    });
  }
}
