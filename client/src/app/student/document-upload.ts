import { Component, OnInit, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { FormKey } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { DayPipe } from '../shared/day';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { formTitles, submitted } from '../shared/work';
import { WorkContent } from '../shared/work-content';
import { UploadForm } from './upload-form';
import { canUploadForm } from './no-work';

/** Uploads one document, or a copy of a form from before the start. */
@Component({
  imports: [DayPipe, ListState, PageHeader, Panel, UploadForm, WorkContent],
  template: `
    <app-page-header [heading]="title() || 'Document'" backLink="/student/documents" backText="Documents"
      [intro]="document() ? 'Due ' + (document()!.due | day: 'd MMMM y') + '.' + (type() === 'proposal' ? ' Complete it with your site supervisor.' : '') : ''" />
    <app-list-state [loading]="internship.loading()" [error]="internship.error()" (retry)="internship.load()" />
    @if (!internship.loading() && !internship.error()) {
      @if (!title()) { <div class="notice bad" role="alert">This document was not found.</div> }
      @else if (!editable()) { <div class="notice warn">You cannot upload this now.</div> }
      @else {
        <app-panel heading="Submit your form">
          <div class="stack">
            @if (document()?.review?.decision === 'Changes asked') { <div class="notice warn"><strong>Your supervisor asked for changes.</strong><div class="text">{{ document()!.review!.comment }}</div></div> }
            @else if (replaces()) { <div class="notice">You already submitted this. A new file replaces it.</div> }
            @if (formKey()) { <p>This copy is optional. {{ type() === 'agreement' ? 'You still accept the agreement online, under My internship.' : 'The Internship Office still needs the signed paper form.' }}</p> }
            @if (type() === 'finalReport') {
              <p>Write 10 to 15 pages: Times New Roman, 12 pt, 1.5 spacing, justified. Include your offer letter and completion certificate in the same PDF.</p>
              <p>Also hand a spiral-bound copy to the Internship Office.</p>
            }
            <app-upload-form [templateKey]="type()" [button]="replaces() ? 'Replace file' : 'Submit'" [send]="send" (sent)="done()" />
          </div>
        </app-panel>
        @if (document()?.content && !document()!.file) { <app-panel heading="What you wrote online before"><app-work-content [item]="document()!" /></app-panel> }
      }
    }
  `
})
export class DocumentUpload implements OnInit {
  private readonly placements = inject(PlacementService);
  private readonly router = inject(Router);
  /** From the address, such as documents/proposal. */
  readonly type = input.required<string>();
  protected readonly internship = new Loader(() => this.placements.myInternship());
  protected readonly document = computed(() => this.internship.value()?.documents.find((d) => d.type === this.type() && d.type !== 'progress'));
  /** Set when this is the agreement or the registration form. */
  protected readonly formKey = computed(() =>
    this.internship.value() && Object.hasOwn(formTitles, this.type()) ? this.type() as FormKey : null);
  protected readonly title = computed(() => (this.formKey() ? formTitles[this.formKey()!] : this.document()?.title));
  protected readonly editable = computed(() => (this.formKey() ? canUploadForm(this.internship.value(), this.formKey()!) : this.document()?.editable));
  protected readonly replaces = computed(() =>
    this.formKey() ? !!this.internship.value()!.forms?.[this.formKey()!] : !!this.document() && submitted(this.document()!));
  protected readonly send = (file: File) => this.placements.uploadDocument(this.internship.value()!.id, this.type(), file);

  ngOnInit(): void { this.internship.load(); }

  protected done(): void { void this.router.navigate(['/student/documents'], { queryParams: { submitted: this.type() } }); }
}
