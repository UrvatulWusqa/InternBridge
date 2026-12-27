import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ApiError } from '../core/api.service';
import { Template } from '../core/models';
import { TemplateService } from '../core/template.service';
import { FileUpload } from '../shared/file-upload';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { TemplateLink } from '../shared/template-link';

/** The officer adds or replaces the blank Word forms that students download. */
@Component({
  imports: [DatePipe, ReactiveFormsModule, FileUpload, ListState, PageHeader, Panel, TemplateLink],
  template: `
    <app-page-header heading="Templates" intro="The blank Word forms that students download, fill in and upload as a PDF." />
    <app-list-state [loading]="templates.loading()" [error]="templates.error()" (retry)="templates.load()" />
    @if (message()) { <div class="notice good" role="status">{{ message() }}</div> }
    @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
    @if (templates.value(); as all) {
      <app-panel [flush]="true">
        <table class="table">
          <thead><tr><th style="width: 24%">Form</th><th style="width: 32%">Current file</th><th style="width: 16%">Download</th><th></th></tr></thead>
          <tbody>
            @for (t of all; track t.key) {
              <tr>
                <th scope="row">{{ t.title }}</th>
                <td data-label="Current file">@if (t.file) { <div class="text">{{ t.name }}</div><div class="sub">Updated {{ t.updatedAt | date: 'd MMM y' }}</div> } @else { <span class="small">No file yet</span> }</td>
                <td data-label="Download">@if (t.file) { <app-template-link [template]="t" /> }</td>
                <td><div class="upload">
                  <app-file-upload [compact]="true" [linkText]="t.file ? 'Replace file' : 'Choose file'" accept=".docx" [label]="'Word file for ' + t.title" [formControl]="control(t.key)" />
                  @if (control(t.key).value) { <button class="btn" type="button" [disabled]="!!saving()" (click)="save(t)">{{ saving() === t.key ? 'Saving…' : 'Save' }}</button> }
                </div></td>
              </tr>
            }
          </tbody>
        </table>
      </app-panel>
    }
  `,
  styles: `.upload { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px 16px; }`
})
export class TemplatesPage implements OnInit {
  private readonly service = inject(TemplateService);
  protected readonly templates = new Loader(() => this.service.list());
  /** One file picker for each form. */
  private readonly controls = new Map<string, FormControl<File | null>>();
  protected readonly saving = signal('');
  protected readonly message = signal('');
  protected readonly error = signal('');

  ngOnInit(): void { this.templates.load(); }

  protected control(key: string): FormControl<File | null> {
    if (!this.controls.has(key)) this.controls.set(key, new FormControl<File | null>(null));
    return this.controls.get(key)!;
  }

  protected save({ key, title }: Template): void {
    this.saving.set(key);
    this.message.set('');
    this.error.set('');
    this.service.save(key, this.control(key).value!).subscribe({
      next: (all) => { this.saving.set(''); this.control(key).reset(); this.templates.value.set(all); this.message.set(`The template "${title}" was saved.`); },
      error: (error: ApiError) => { this.saving.set(''); this.error.set(error.message); }
    });
  }
}
