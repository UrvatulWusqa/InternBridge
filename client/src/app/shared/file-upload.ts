import { Component, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { ControlValueAccessor, NgControl } from '@angular/forms';
import { errorText } from './form-errors';

const MAX_MB = 10;
let nextId = 0;

/** A file picker that works as a reactive form control. `compact` shows only a link, such as "Replace file". */
@Component({
  selector: 'app-file-upload',
  template: `
    <input #picker type="file" [id]="id" [accept]="accept()" (change)="choose()" (blur)="onTouched()"
      [attr.aria-label]="label()" [attr.aria-describedby]="id + '-error'" />
    @if (compact()) {
      <label class="replace" [for]="id">{{ file() ? 'Change file' : linkText() }}</label>
      @if (file()) { <span class="name">{{ file()!.name }}</span> }
    } @else {
      <div class="label">{{ label() }}</div>
      <label class="box" [class.failed]="error" [for]="id">
        <span class="name">{{ file()?.name || typeName + ', up to ' + maxMb + ' MB' }}</span>
        <span class="action">{{ file() ? 'Change file' : 'Choose file' }}</span>
      </label>
    }
    <div class="error" [id]="id + '-error'">{{ error }}</div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 6px; min-width: 0; position: relative; }
    input { position: absolute; width: 1px; height: 1px; opacity: 0; }
    input:focus-visible ~ label { outline: 3px solid var(--primary); outline-offset: 2px; }
    .label { font-weight: 600; }
    .box { min-height: 64px; padding: 12px 14px; display: flex; align-items: center; justify-content: space-between; gap: 12px;
      border: 1px dashed var(--field-line); border-radius: 8px; background: #f3f7f8; cursor: pointer; }
    .box.failed { border-color: var(--error); }
    .name { min-width: 0; overflow-wrap: anywhere; }
    .action { color: var(--primary); font-weight: 600; white-space: nowrap; }
    .replace { min-height: 44px; display: inline-flex; align-items: center; align-self: flex-start; color: var(--primary); font-weight: 600;
      text-decoration: underline; cursor: pointer; }
    .error { color: var(--error); font-size: 15px; }
    .error:empty { display: none; }
  `
})
export class FileUpload implements ControlValueAccessor {
  readonly label = input('File');
  readonly accept = input('.pdf');
  readonly compact = input(false);
  readonly linkText = input('Replace file');
  readonly requiredText = input('Choose a file.');
  protected readonly id = `file-${++nextId}`;
  protected readonly maxMb = MAX_MB;
  protected readonly file = signal<File | null>(null);
  private readonly picker = viewChild.required<ElementRef<HTMLInputElement>>('picker');
  private readonly control = inject(NgControl, { self: true });
  private onChange: (file: File | null) => void = () => {};
  protected onTouched: () => void = () => {};

  constructor() {
    this.control.valueAccessor = this;
  }

  protected get typeName(): string { return this.accept() === '.docx' ? 'Word file (.docx)' : this.accept().slice(1).toUpperCase(); }

  protected get error(): string {
    return this.control.touched && this.control.invalid ? errorText(this.control.control, { required: this.requiredText() }) : '';
  }

  /** Early checks only. The API checks the type, content and size again. */
  protected choose(): void {
    const picker = this.picker().nativeElement;
    const file = picker.files?.[0] ?? null;
    picker.value = ''; // Lets the person choose the same file again after correcting it.
    if (!file) return;
    const problem = !file.name.toLowerCase().endsWith(this.accept())
      ? `This is not a ${this.typeName}. Choose another file.`
      : file.size > MAX_MB * 1024 * 1024 ? `This file is over ${MAX_MB} MB. Choose a smaller file.` : '';
    this.file.set(problem ? null : file);
    this.onTouched();
    this.onChange(problem ? null : file);
    if (problem) this.control.control?.setErrors({ server: problem });
  }

  writeValue(file: File | null): void { this.file.set(file); }
  registerOnChange(fn: (file: File | null) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
}
