import { Component, inject, input, signal } from '@angular/core';
import { ApiError } from '../core/api.service';
import { Template } from '../core/models';
import { TemplateService } from '../core/template.service';

/** Downloads one blank form, or says that the office has not added it yet. */
@Component({
  selector: 'app-template-link',
  template: `
    @if (template()?.file) { <button class="link" type="button" [attr.aria-label]="'Download the template: ' + template()!.title" (click)="download()">{{ text() }}</button> }
    @else { <span class="small">Not available yet</span> }
    @if (error()) { <div class="field-error" role="alert">{{ error() }}</div> }
  `
})
export class TemplateLink {
  private readonly templates = inject(TemplateService);
  readonly template = input<Template>();
  readonly text = input('Download');
  protected readonly error = signal('');

  protected download(): void {
    this.error.set('');
    this.templates.download(this.template()!).subscribe({ error: (error: ApiError) => this.error.set(error.message) });
  }
}
