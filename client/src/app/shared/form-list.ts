import { Component, inject, input, signal } from '@angular/core';
import { ApiError } from '../core/api.service';
import { FileService } from '../core/file.service';
import { FormKey, Internship } from '../core/models';
import { StatusBadge } from './status-badge';
import { formBadge, formTitles } from './work';

/** The forms from before the start and how far they are. A form can be opened once the student has submitted it. */
@Component({
  selector: 'app-form-list',
  imports: [StatusBadge],
  template: `
    <div class="checks">
      @for (key of keys; track key) {
        <div>
          @if (internship().forms?.[key]; as form) { <button class="link" type="button" (click)="open(form.file, key)">{{ titles[key] }}</button> } @else { {{ titles[key] }} }
          <app-status-badge [status]="badge(internship().forms?.[key]).text" [tone]="badge(internship().forms?.[key]).tone" />
        </div>
      }
    </div>
    @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
  `
})
export class FormList {
  private readonly files = inject(FileService);
  readonly internship = input.required<Internship>();
  protected readonly titles = formTitles;
  protected readonly badge = formBadge;
  protected readonly keys = Object.keys(formTitles) as FormKey[];
  protected readonly error = signal('');

  protected open(file: string, key: FormKey): void {
    this.error.set('');
    this.files.open(file, `${formTitles[key]}.pdf`).subscribe({ error: (error: ApiError) => this.error.set(error.message) });
  }
}
