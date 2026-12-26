import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { WorkDocument } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { DayPipe } from '../shared/day';
import { FileUpload } from '../shared/file-upload';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { StatusBadge } from '../shared/status-badge';
import { submitted } from '../shared/work';
import { WorkViewer } from '../shared/work-dialog';
import { NoWork, hasStarted } from './no-work';

@Component({
  imports: [ReactiveFormsModule, RouterLink, DayPipe, FileUpload, ListState, NoWork, PageHeader, Panel, StatusBadge],
  template: `
    <app-page-header heading="Documents" intro="Everything you need to submit, in date order." />
    <app-list-state [loading]="internship.loading()" [error]="internship.error()" (retry)="internship.load()" />
    @if (loaded() && !started()) { <app-no-work /> }
    @if (started() && internship.value(); as i) {
      @if (saved()) { <div class="notice good" role="status">Your final report was submitted.</div> }
      <app-panel [flush]="true">
        <table class="table">
          <thead><tr><th style="width: 36%">Document</th><th style="width: 20%">Due</th><th style="width: 24%">Status</th><th></th></tr></thead>
          <tbody>
            <tr><th scope="row">Agreement</th><td>{{ i.startDate | day }}</td><td><app-status-badge status="Accepted" /></td><td><a class="link" routerLink="/student/internship">View</a></td></tr>
            @for (d of i.documents; track d.title) {
              <tr>
                <th scope="row">{{ d.title }}</th><td>{{ d.due | day }}</td>
                <td><app-status-badge [status]="d.status" [tone]="d.overdue ? 'bad' : undefined" />
                  @if (d.late) { <div class="sub">Late{{ d.counts === undefined ? '' : d.counts ? ', counts' : ', does not count' }}</div> }</td>
                <td>
                  @if (d.type === 'finalReport') { @if (submitted(d)) { <button class="link" type="button" (click)="viewer.open(d)">View</button> } @else if (!d.editable && open(i.status)) { <span class="small">From {{ d.opens | day: 'd MMM' }}</span> } }
                  @else if (d.editable) { <a class="link" [routerLink]="[d.type, d.number]" [attr.aria-label]="action(d) + ' ' + d.title">{{ action(d) }}</a> }
                  @else if (submitted(d)) { <button class="link" type="button" [attr.aria-label]="'View ' + d.title" (click)="viewer.open(d)">View</button> }
                  @else if (open(i.status)) { <span class="small">From {{ d.opens | day: 'd MMM' }}</span> }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </app-panel>
      @if (report()?.editable) {
        <div class="with-side">
          <app-panel heading="Final report">
            <form class="stack" [formGroup]="form" (ngSubmit)="submit(i.id)" novalidate>
              <p>Use the university template: 10 to 15 pages, Times New Roman, 12 pt, 1.5 spacing, justified.</p>
              <p>Include your offer letter and completion certificate in the same PDF.</p>
              @if (submitted(report()!)) { <div class="notice">You already submitted a report. A new file replaces it until the evaluation starts.</div> }
              @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
              <app-file-upload label="Your report" requiredText="Choose your final report as a PDF." formControlName="file" />
              <div class="row"><button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Submitting…' : submitted(report()!) ? 'Replace report' : 'Submit report' }}</button></div>
            </form>
          </app-panel>
          <app-panel heading="Printed copy"><p class="muted">Also hand a spiral-bound copy to the Internship Office.</p></app-panel>
        </div>
      }
    }
  `
})
export class Documents implements OnInit {
  private readonly placements = inject(PlacementService);
  protected readonly viewer = inject(WorkViewer);
  protected readonly submitted = submitted;
  protected readonly internship = new Loader(() => this.placements.myInternship());
  protected readonly loaded = computed(() => !this.internship.loading() && !this.internship.error());
  protected readonly started = computed(() => hasStarted(this.internship.value()));
  protected readonly report = computed(() => this.internship.value()?.documents.find((d) => d.type === 'finalReport'));
  protected readonly form = new FormGroup({ file: new FormControl<File | null>(null, Validators.required) });
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal('');

  ngOnInit(): void { this.internship.load(); }

  protected open(status: string): boolean { return ['Active', 'Documents due'].includes(status); }
  protected action(d: WorkDocument): string { return submitted(d) ? 'Edit' : d.status === 'Draft' ? 'Continue' : 'Start'; }

  protected submit(id: string): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.saved.set(false);
    this.error.set('');
    this.placements.saveFinalReport(id, this.form.value.file!).subscribe({
      next: (internship) => { this.saving.set(false); this.saved.set(true); this.form.reset(); this.internship.value.set(internship); },
      error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); }
    });
  }
}
