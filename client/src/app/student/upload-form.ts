import { Component, inject, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { ApiError } from '../core/api.service';
import { Internship, Template } from '../core/models';
import { TemplateService } from '../core/template.service';
import { FileUpload } from '../shared/file-upload';
import { Loader } from '../shared/loader';
import { TemplateLink } from '../shared/template-link';

/** Download the template, then upload the filled form as a PDF. */
@Component({
  selector: 'app-upload-form',
  imports: [ReactiveFormsModule, FileUpload, TemplateLink],
  template: `
    <form class="stack" [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <ol>
        <li>Download the template: <app-template-link [template]="template()" text="Download Word template" /></li>
        <li>Fill it in, and save it as a PDF.</li>
        <li>Upload the PDF here.</li>
      </ol>
      @if (templates.error()) { <div class="notice bad" role="alert">{{ templates.error() }}</div> }
      @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
      <app-file-upload label="Your PDF" requiredText="Choose your filled form as a PDF." formControlName="file" />
      <div class="row"><button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Uploading…' : button() }}</button></div>
    </form>
  `,
  styles: `ol { margin: 0; padding-left: 24px; } li { min-height: 32px; } app-template-link { display: inline-block; }`
})
export class UploadForm {
  /** Which template belongs to this form. */
  readonly templateKey = input.required<string>();
  readonly button = input('Submit');
  readonly send = input.required<(file: File) => Observable<Internship>>();
  readonly sent = output<Internship>();
  private readonly service = inject(TemplateService);
  protected readonly templates = new Loader(() => this.service.list());
  protected readonly form = new FormGroup({ file: new FormControl<File | null>(null, Validators.required) });
  protected readonly saving = signal(false);
  protected readonly error = signal('');

  constructor() { this.templates.load(); }

  protected template(): Template | undefined { return this.templates.value()?.find((t) => t.key === this.templateKey()); }

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.send()(this.form.value.file!).subscribe({
      next: (internship) => { this.saving.set(false); this.form.reset(); this.sent.emit(internship); },
      error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); }
    });
  }
}
