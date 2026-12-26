import { Component, input, signal } from '@angular/core';
import { ControlValueAccessor, NgControl } from '@angular/forms';
import { inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { errorText } from './form-errors';

/** A file picker that works as a reactive form control. */
@Component({
  selector: 'app-file-upload',
  imports: [MatButtonModule, MatIconModule],
  template: `
    <div class="row">
      <button mat-stroked-button type="button" (click)="picker.click()" [disabled]="disabled()">
        <mat-icon>upload_file</mat-icon>{{ label() }}
      </button>
      <span class="wrap muted">{{ file()?.name || hint() }}</span>
    </div>
    <input #picker type="file" hidden [accept]="accept()" [attr.aria-label]="label()" (change)="choose(picker)" />
    @if (control?.touched && control?.invalid) { <p class="error" role="alert">{{ errorText(control!.control) }}</p> }
  `,
  styles: `
    .row { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
    .error { color: var(--bad); font-size: 13px; margin: 4px 0 0; }
  `
})
export class FileUpload implements ControlValueAccessor {
  readonly label = input('Choose a file');
  readonly hint = input('');
  readonly accept = input('.pdf');

  protected readonly file = signal<File | null>(null);
  protected readonly disabled = signal(false);
  protected readonly errorText = errorText;
  protected readonly control = inject(NgControl, { self: true, optional: true });
  private onChange: (file: File | null) => void = () => {};
  private onTouched: () => void = () => {};

  constructor() {
    if (this.control) this.control.valueAccessor = this;
  }

  choose(picker: HTMLInputElement): void {
    const file = picker.files?.[0] ?? null;
    picker.value = ''; // Lets the person choose the same file again after correcting it.
    if (!file) return;
    this.file.set(file);
    this.onTouched();
    this.onChange(file);
  }

  writeValue(file: File | null): void { this.file.set(file); }
  registerOnChange(fn: (file: File | null) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void { this.disabled.set(disabled); }
}
