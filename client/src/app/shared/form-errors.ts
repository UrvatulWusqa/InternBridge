import { AbstractControl, FormGroup } from '@angular/forms';
import { ApiError } from '../core/api.service';

/** Text to show beside a field. */
export function errorText(control: AbstractControl | null): string {
  const errors = control?.errors;
  if (!errors) return '';
  if (errors['server']) return errors['server'];
  if (errors['required'] || errors['requiredTrue']) return 'This field is required';
  if (errors['email']) return 'Enter a valid email';
  if (errors['minlength']) return `Use at least ${errors['minlength'].requiredLength} characters`;
  if (errors['maxlength']) return `Use at most ${errors['maxlength'].requiredLength} characters`;
  if (errors['min']) return `The smallest value is ${errors['min'].min}`;
  if (errors['max']) return `The largest value is ${errors['max'].max}`;
  return 'Check this value';
}

/** Puts the API's field messages beside the matching fields. They clear when the person types. */
export function showServerErrors(form: FormGroup, error: ApiError): void {
  for (const [field, message] of Object.entries(error.fields)) {
    form.get(field)?.setErrors({ server: message });
  }
  form.markAllAsTouched();
}

/** Copies form values into FormData, which is needed when a file is sent too. */
export function toFormData(values: Record<string, unknown>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (value instanceof File) data.append(key, value);
    else if (value !== null && value !== undefined) data.append(key, String(value));
  }
  return data;
}
