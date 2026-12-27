import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ApiError } from '../core/api.service';
import { RequestItem, RequestKey } from '../core/models';
import { Field, InputDirective } from '../shared/field';
import { showServerErrors } from '../shared/form-errors';

/** The same keys as server/src/config/companyRequests.js. With `describe`, the officer types what is needed. */
const OPTIONS: { key: RequestKey; label: string; describe?: string }[] = [
  { key: 'document', label: 'Clearer registration document' },
  { key: 'additionalDocument', label: 'Additional document', describe: 'For example, tax certificate.' },
  { key: 'registrationNo', label: 'Correct registration number' },
  { key: 'name', label: 'Correct company name' },
  { key: 'website', label: 'Working website' },
  { key: 'contact', label: 'Contact details' },
  { key: 'other', label: 'Other', describe: 'For example, office address.' }
];

/** The list of things that an officer can ask a company for. */
@Component({
  selector: 'app-request-picker',
  imports: [ReactiveFormsModule, Field, InputDirective],
  template: `
    <fieldset [formGroup]="form">
      <legend>What does the company have to send?</legend>
      @for (o of options; track o.key) {
        <div [formGroupName]="o.key">
          <label class="choice"><input type="checkbox" formControlName="on" (change)="error.set('')" />{{ o.label }}</label>
          @if (form.controls[o.key].controls.on.value) {
            <div class="more">
              @if (o.describe) { <app-field label="What is needed?" [hint]="o.describe"><input appInput maxlength="100" formControlName="detail" [attr.aria-label]="o.label + ': what is needed?'" /></app-field> }
              <app-field label="Note (optional)"><input appInput maxlength="500" formControlName="note" [attr.aria-label]="o.label + ': note'" /></app-field>
            </div>
          }
        </div>
      }
    </fieldset>
    @if (error()) { <div class="field-error" role="alert">{{ error() }}</div> }
  `,
  styles: `.more { margin: 4px 0 12px 30px; display: grid; gap: 14px; }`
})
export class RequestPicker {
  private readonly builder = inject(NonNullableFormBuilder);
  protected readonly options = OPTIONS;
  protected readonly error = signal('');
  protected readonly form = this.builder.group(Object.fromEntries(OPTIONS.map(({ key }) =>
    [key, this.builder.group({ on: false, detail: '', note: '' })])) as Record<RequestKey, ReturnType<RequestPicker['line']>>);

  private line() { return this.builder.group({ on: false, detail: '', note: '' }); }

  /** The chosen items, or null after marking what is missing. */
  read(): Pick<RequestItem, 'key' | 'detail' | 'note'>[] | null {
    const chosen = OPTIONS.filter(({ key }) => this.form.controls[key].controls.on.value);
    this.error.set(chosen.length ? '' : 'Choose at least one item.');
    let complete = chosen.length > 0;
    const items = chosen.map(({ key, describe }) => {
      const { detail, note } = this.form.controls[key].getRawValue();
      if (describe && !detail.trim()) {
        this.form.controls[key].controls.detail.setErrors({ server: 'Say what is needed.' });
        this.form.controls[key].controls.detail.markAsTouched();
        complete = false;
      }
      return { key, note: note.trim(), ...(describe && { detail: detail.trim() }) };
    });
    return complete ? items : null;
  }

  showErrors(error: ApiError): void {
    this.error.set(error.fields['items'] ?? '');
    showServerErrors(this.form, error);
  }
}
