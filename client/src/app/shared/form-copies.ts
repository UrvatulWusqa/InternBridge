import { DatePipe } from '@angular/common';
import { Component, inject, input, signal } from '@angular/core';
import { ApiError } from '../core/api.service';
import { FileService } from '../core/file.service';
import { FormKey, Internship } from '../core/models';
import { formTitles } from './work';

/** The copies of the agreement and registration form that the student uploaded, for the officer and the faculty supervisor. */
@Component({
  selector: 'app-form-copies',
  imports: [DatePipe],
  template: `
    @for (key of keys; track key) {
      <div>
        @if (internship().forms?.[key]; as form) {
          <button class="link" type="button" (click)="open(form.file, key)">{{ titles[key] }}</button><div class="small">Uploaded {{ form.at | date: 'd MMM y' }}</div>
        } @else { {{ titles[key] }} <div class="small">Not uploaded</div> }
      </div>
    }
    @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
  `,
  styles: `:host { display: grid; gap: 12px; }`
})
export class FormCopies {
  private readonly files = inject(FileService);
  readonly internship = input.required<Internship>();
  protected readonly titles = formTitles;
  protected readonly keys = Object.keys(formTitles) as FormKey[];
  protected readonly error = signal('');

  protected open(file: string, key: FormKey): void {
    this.error.set('');
    this.files.open(file, `${formTitles[key]}.pdf`).subscribe({ error: (error: ApiError) => this.error.set(error.message) });
  }
}
