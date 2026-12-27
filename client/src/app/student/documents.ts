import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { FileService } from '../core/file.service';
import { FormKey, Template, WorkDocument } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { TemplateService } from '../core/template.service';
import { DayPipe } from '../shared/day';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { StatusBadge } from '../shared/status-badge';
import { TemplateLink } from '../shared/template-link';
import { disapproved, formBadge, formTitles, submitted } from '../shared/work';
import { WorkViewer } from '../shared/work-dialog';
import { NoWork, canUploadForm, hasStarted } from './no-work';

@Component({
  imports: [RouterLink, DayPipe, ListState, NoWork, PageHeader, Panel, StatusBadge, TemplateLink],
  template: `
    <app-page-header heading="Documents" intro="Download each template, fill it in, and upload it as a PDF." />
    <app-list-state [loading]="internship.loading()" [error]="internship.error()" (retry)="internship.load()" />
    @if (sentTitle(); as title) { <div class="notice good" role="status">{{ title }} was submitted.</div> }
    @if (error() || templates.error()) { <div class="notice bad" role="alert">{{ error() || templates.error() }}</div> }
    @if (loaded() && !current()) { <app-no-work /> }
    @if (current(); as i) {
      <app-panel [flush]="true">
        <table class="table">
          <thead><tr><th style="width: 24%">Document</th><th style="width: 19%">Template</th><th style="width: 13%">Due</th><th style="width: 22%">Status</th><th></th></tr></thead>
          <tbody>
            @for (key of formKeys; track key) {
              <tr>
                <th scope="row">{{ formTitles[key] }}</th>
                <td data-label="Template"><app-template-link [template]="template(key)" /></td>
                <td data-label="Due">{{ i.startDate | day }}</td>
                <td data-label="Status"><app-status-badge [status]="formBadge(i.forms?.[key]).text" [tone]="formBadge(i.forms?.[key]).tone" />
                  @if (disapproved(i.forms?.[key])) { <div class="sub">Reason: {{ i.forms![key]!.review!.comment }}</div> }</td>
                <td><div class="actions">
                  @if (i.forms?.[key]; as form) { <button class="link" type="button" [attr.aria-label]="'View ' + formTitles[key]" (click)="open(form.file, key)">View</button> }
                  @if (canUpload(i, key)) { <a class="link" [routerLink]="key" [attr.aria-label]="(disapproved(i.forms?.[key]) ? 'Upload again: ' : i.forms?.[key] ? 'Replace ' : 'Upload ') + formTitles[key]">{{ disapproved(i.forms?.[key]) ? 'Upload again' : i.forms?.[key] ? 'Replace' : 'Upload' }}</a> }
                  @else if (['Pending approval', 'Awaiting supervisor'].includes(i.status)) { <span class="small">Opens when your supervisor is assigned</span> }
                </div></td>
              </tr>
            }
            @if (started()) {
              @for (d of i.documents; track d.title) {
                <tr>
                  <th scope="row">{{ d.title }}</th>
                  <td data-label="Template">@if (d.type === 'progress') { <span class="small">Written online</span> } @else { <app-template-link [template]="template(d.type)" /> }</td>
                  <td data-label="Due">{{ d.due | day }}</td>
                  <td data-label="Status"><app-status-badge [status]="d.status" [tone]="d.overdue ? 'bad' : undefined" />
                    @if (d.late) { <div class="sub">Late{{ d.counts === undefined ? '' : d.counts ? ', counts' : ', does not count' }}</div> }</td>
                  <td><div class="actions">
                    @if (submitted(d)) { <button class="link" type="button" [attr.aria-label]="'View ' + d.title" (click)="viewer.open(d)">View</button> }
                    @if (d.editable) { <a class="link" [routerLink]="d.type === 'progress' ? [d.type, d.number] : [d.type]" [attr.aria-label]="action(d) + ' ' + d.title">{{ action(d) }}</a> }
                    @else if (!submitted(d) && ['Active', 'Documents due'].includes(i.status)) { <span class="small">From {{ d.opens | day: 'd MMM' }}</span> }
                  </div></td>
                </tr>
              }
            }
          </tbody>
        </table>
      </app-panel>
      @if (!started()) { <app-no-work text="The other documents open when your internship starts." /> }
    }
  `,
  styles: `.actions { display: flex; flex-wrap: wrap; gap: 0 18px; align-items: center; }`
})
export class Documents implements OnInit {
  private readonly placements = inject(PlacementService);
  private readonly files = inject(FileService);
  private readonly templateService = inject(TemplateService);
  protected readonly viewer = inject(WorkViewer);
  /** From the address after an upload: what was just submitted. */
  readonly justSent = input<string | undefined>(undefined, { alias: 'submitted' });
  protected readonly submitted = submitted;
  protected readonly canUpload = canUploadForm;
  protected readonly formTitles = formTitles;
  protected readonly formBadge = formBadge;
  protected readonly disapproved = disapproved;
  protected readonly formKeys = Object.keys(formTitles) as FormKey[];
  protected readonly internship = new Loader(() => this.placements.myInternship());
  protected readonly templates = new Loader(() => this.templateService.list());
  protected readonly error = signal('');
  protected readonly loaded = computed(() => !this.internship.loading() && !this.internship.error());
  protected readonly started = computed(() => hasStarted(this.internship.value()));
  protected readonly current = computed(() => {
    const internship = this.internship.value();
    return internship && !['Rejected', 'Cancelled'].includes(internship.status) ? internship : null;
  });
  protected readonly sentTitle = computed(() => {
    const type = this.justSent();
    const found = this.current()?.documents.find((d) => d.type === type && submitted(d));
    return found?.title ?? this.formKeys.filter((key) => key === type && this.current()?.forms?.[key]).map((key) => formTitles[key])[0];
  });

  ngOnInit(): void { this.internship.load(); this.templates.load(); }

  protected template(key: string): Template | undefined { return this.templates.value()?.find((t) => t.key === key); }
  protected action(d: WorkDocument): string {
    if (d.type === 'progress') return submitted(d) ? 'Edit' : d.status === 'Draft' ? 'Continue' : 'Start';
    return submitted(d) ? 'Replace' : 'Upload';
  }
  protected open(file: string, key: FormKey): void {
    this.error.set('');
    this.files.open(file, `${formTitles[key]}.pdf`).subscribe({ error: (error: ApiError) => this.error.set(error.message) });
  }
}
