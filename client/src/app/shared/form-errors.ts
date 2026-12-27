import { AbstractControl, FormGroup, ValidationErrors } from '@angular/forms';
import { ApiError } from '../core/api.service';

/** Angular's own email rule accepts "student@example", but the API needs a full domain. */
export function fullEmail(control: AbstractControl): ValidationErrors | null {
  return !control.value || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(control.value.trim()) ? null : { email: true };
}

const REGISTRATION_NO = /^[A-Z]{2}\d{2}-[A-Z]{2,5}-\d{3}$/i;
export const STUDENT_EMAIL_DOMAIN = 'isbstudent.comsats.edu.pk';
const compact = (value: string) => value.replace(/\s+/g, '');

/** For example FA23-BCS-101, in small or capital letters. */
export const registrationNumber = (control: AbstractControl): ValidationErrors | null =>
  !control.value || REGISTRATION_NO.test(compact(control.value)) ? null : { registrationNo: true };

/** The email must be the registration number in the same form, at the university's domain. */
export function studentEmail(control: AbstractControl): ValidationErrors | null {
  const number = compact(control.parent?.get('registrationNo')?.value ?? '').toLowerCase();
  const email = control.value.trim().toLowerCase();
  // Until the number itself is right, only the domain can be checked.
  const right = REGISTRATION_NO.test(number) ? email === `${number}@${STUDENT_EMAIL_DOMAIN}` : email.endsWith(`@${STUDENT_EMAIL_DOMAIN}`);
  return !email || right ? null : { studentEmail: true };
}

/** What a new password needs. The API checks the same rules, and also refuses common and personal passwords. */
export const passwordRules = [
  { text: '8 characters or more', isRight: (p: string) => p.length >= 8 },
  { text: 'A capital letter', isRight: (p: string) => /\p{Lu}/u.test(p) },
  { text: 'A small letter', isRight: (p: string) => /\p{Ll}/u.test(p) },
  { text: 'A number', isRight: (p: string) => /\p{N}/u.test(p) },
  { text: 'A symbol, such as ! or #', isRight: (p: string) => /[^\p{L}\p{N}\s]/u.test(p) }
];
export const strongPassword = (control: AbstractControl): ValidationErrors | null =>
  passwordRules.every((rule) => rule.isRight(control.value ?? '')) ? null : { password: true };

/** Text to show under a field. It says how to fix the problem. */
export function errorText(control: AbstractControl | null, messages: Record<string, string> = {}): string {
  const errors = control?.errors;
  if (!errors) return '';
  if (errors['server']) return errors['server'];
  const rule = Object.keys(errors)[0];
  if (messages[rule]) return messages[rule];
  switch (rule) {
    case 'required': return 'Fill in this field.';
    case 'email': return 'This email looks incomplete. Check the part after the @.';
    case 'min': return `Enter ${errors['min'].min} or more.`;
    case 'max': return `Enter ${errors['max'].max} or less.`;
    default: return 'Check this value.';
  }
}

/** Puts the API's field messages under the matching fields. They clear when the person types. */
export function showServerErrors(form: FormGroup, error: ApiError, prefix = ''): void {
  for (const [field, message] of Object.entries(error.fields)) {
    form.get(field.replace(prefix, ''))?.setErrors({ server: message });
  }
  form.markAllAsTouched();
}

/** For example "Fix the 2 fields marked in red." Empty when nothing is wrong. */
export function fixFieldsText(form: FormGroup): string {
  const count = Object.values(form.controls).filter((control) => control.invalid).length;
  if (!count) return '';
  return count === 1 ? 'Fix the field marked in red.' : `Fix the ${count} fields marked in red.`;
}

/** Turns "Angular, Git" into a list. */
export const splitList = (text: string): string[] => text.split(',').map((part) => part.trim()).filter(Boolean);

/** For a field with a comma-separated list. */
export const listRequired = (control: AbstractControl): ValidationErrors | null =>
  splitList(control.value ?? '').length ? null : { required: true };

/** Copies form values into FormData, which is needed when a file is sent too. */
export function toFormData(values: Record<string, unknown>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (value instanceof File) data.append(key, value);
    else if (value !== null && value !== undefined) data.append(key, String(value));
  }
  return data;
}

export const isWebLink = (text: string): boolean => /^https?:\/\//i.test(text);

/** People often type "company.com", but the API needs the full address. */
export function fullAddress(website: string): string {
  const value = website.trim();
  return !value || /^https?:\/\//i.test(value) ? value : `https://${value}`;
}
