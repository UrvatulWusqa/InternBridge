import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule } from '@angular/material/paginator';
import { Subject, catchError, debounceTime, merge, of, map, switchMap, tap } from 'rxjs';
import { ApiError } from '../core/api.service';
import { ImportResult, StudentPage } from '../core/models';
import { OfficerService } from '../core/officer.service';
import { FileUpload } from '../shared/file-upload';
import { ListState } from '../shared/list-state';

@Component({
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatPaginatorModule, FileUpload, ListState],
  template: `
    <h1>Student list</h1>
    <p class="page-intro">Only students on this list can sign up. Uploading a newer file updates the students who are already here.</p>

    <section class="panel">
      <h2>Upload a CSV file</h2>
      <p class="muted">Columns: Registration no., Name, University email, Program, Completed semesters, CGPA</p>
      <div class="actions">
        <app-file-upload [formControl]="file" accept=".csv" label="Choose CSV file" />
        <button mat-flat-button type="button" [disabled]="importing() || !file.value" (click)="upload()">
          {{ importing() ? 'Uploading…' : 'Upload list' }}
        </button>
      </div>
      @if (importError()) { <div class="notice bad" role="alert" style="margin: 16px 0 0">{{ importError() }}</div> }
      @if (result(); as r) {
        <div class="notice" [class.good]="!r.skipped" [class.warn]="r.skipped" role="status" style="margin: 16px 0 0">
          {{ r.added }} added, {{ r.updated }} updated, {{ r.skipped }} skipped.
        </div>
        @if (r.problems.length || r.warnings.length) {
          <div class="table-wrap" style="margin-top: 12px">
            <table>
              <thead><tr><th class="number">Line</th><th>Registration no.</th><th>Result</th></tr></thead>
              <tbody>
                @for (row of r.problems; track row.line) {
                  <tr><td class="number">{{ row.line }}</td><td>{{ row.registrationNo }}</td><td>Skipped: {{ row.message }}</td></tr>
                }
                @for (row of r.warnings; track row.line) {
                  <tr><td class="number">{{ row.line }}</td><td>{{ row.registrationNo }}</td><td>Note: {{ row.message }}</td></tr>
                }
              </tbody>
            </table>
          </div>
        }
      }
    </section>

    <section class="panel">
      <h2>Eligible students</h2>
      <mat-form-field style="width: min(100%, 360px)">
        <mat-label>Search by number, name or email</mat-label>
        <input matInput type="search" [formControl]="search" />
      </mat-form-field>
      <app-list-state [loading]="loading()" [error]="error()" [empty]="!list()?.students?.length"
        [emptyText]="search.value ? 'No student matches this search.' : 'No students yet. Upload the list above.'" (retry)="reload.next(1)" />
      @if (list(); as l) {
        @if (l.students.length) {
          <div class="table-wrap">
            <table>
              <thead><tr><th>Registration no.</th><th>Name</th><th>Email</th><th>Program</th><th class="number">Semesters</th>
                <th class="number">CGPA</th><th>Account</th></tr></thead>
              <tbody>
                @for (s of l.students; track s.id) {
                  <tr><td>{{ s.registrationNo }}</td><td>{{ s.name }}</td><td>{{ s.email }}</td><td>{{ s.program }}</td>
                    <td class="number">{{ s.completedSemesters }}</td><td class="number">{{ s.cgpa.toFixed(2) }}</td>
                    <td>{{ s.hasAccount ? 'Yes' : 'No' }}</td></tr>
                }
              </tbody>
            </table>
          </div>
          <mat-paginator [length]="l.total" [pageSize]="l.pageSize" [pageIndex]="l.page - 1" [hidePageSize]="true"
            (page)="reload.next($event.pageIndex + 1)" />
        }
      }
    </section>
  `
})
export class StudentList implements OnInit {
  private readonly officer = inject(OfficerService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly file = new FormControl<File | null>(null, Validators.required);
  protected readonly search = new FormControl('', { nonNullable: true });
  protected readonly reload = new Subject<number>();
  protected readonly importing = signal(false);
  protected readonly importError = signal('');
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

  protected upload(): void {
    if (!this.file.value) return;
    this.importing.set(true);
    this.importError.set('');
    this.result.set(null);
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
