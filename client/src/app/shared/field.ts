import { Component, Directive, inject, input } from '@angular/core';
import { NgControl } from '@angular/forms';
import { errorText, passwordRules } from './form-errors';

let nextId = 0;

/** Label above, then hint, input and error. Put one element with `appInput` inside. */
@Component({
  selector: 'app-field',
  template: `
    <label [for]="id">{{ label() }}</label>
    @if (hint()) { <div class="hint" [id]="id + '-hint'">{{ hint() }}</div> }
    <ng-content />
    @if (error; as message) { <div class="error" [id]="id + '-error'">{{ message }}</div> }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    label { font-weight: 600; align-self: flex-start; }
    .hint { color: var(--muted); font-size: 15px; }
    .error { color: var(--error); font-size: 15px; }
  `
})
export class Field {
  readonly label = input.required<string>();
  readonly hint = input('');
  /** Text for a failed rule, such as { required: 'Enter your job title.' } */
  readonly messages = input<Record<string, string>>({});
  readonly id = `field-${++nextId}`;
  /** Set by the input inside. */
  control: NgControl | null = null;

  get error(): string {
    return this.control?.touched && this.control.invalid ? errorText(this.control.control, this.messages()) : '';
  }
}

/** Styles an input, select or textarea and connects it to its label, hint and error. */
@Directive({
  selector: '[appInput]',
  host: {
    class: 'input',
    '[id]': 'field?.id',
    '[attr.aria-describedby]': 'describedBy',
    '[attr.aria-invalid]': 'field?.error ? true : null'
  }
})
export class InputDirective {
  protected readonly field = inject(Field, { optional: true });

  constructor() {
    if (this.field) this.field.control = inject(NgControl, { self: true, optional: true });
  }

  protected get describedBy(): string | null {
    if (!this.field) return null;
    const ids = [this.field.hint() && `${this.field.id}-hint`, this.field.error && `${this.field.id}-error`];
    return ids.filter(Boolean).join(' ') || null;
  }
}

/** A password input with a Show button. A new password also shows the rules, and which ones are met. */
@Component({
  selector: 'app-password-field',
  template: `
    <label [for]="id">{{ label() }}</label>
    <div class="box">
      <input class="input" [id]="id" [type]="shown ? 'text' : 'password'" [value]="value" (input)="change($event)" (blur)="touch()"
        [attr.autocomplete]="isNew() ? 'new-password' : 'current-password'" [attr.aria-invalid]="failed ? true : null"
        [attr.aria-describedby]="id + '-help'" />
      <button type="button" (click)="shown = !shown" [attr.aria-label]="shown ? 'Hide password' : 'Show password'">{{ shown ? 'Hide' : 'Show' }}</button>
    </div>
    <div [id]="id + '-help'">
      @if (help) { <div class="help error" role="alert">{{ help }}</div> }
      @if (isNew()) {
        <ul>
          @for (rule of rules; track rule.text) {
            <li [class.good]="rule.isRight(value)" [class.error]="failed && !rule.isRight(value)">
              <span aria-hidden="true">{{ rule.isRight(value) ? '✓' : '•' }}</span> {{ rule.text }}<span class="hidden">{{ rule.isRight(value) ? ', done' : ', still needed' }}</span></li>
          }
        </ul>
        <div class="help">Do not use your name, email or registration number.</div>
      }
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    label { font-weight: 600; align-self: flex-start; }
    .box { position: relative; }
    .box input { padding-right: 84px; }
    button { position: absolute; right: 2px; top: 2px; height: 44px; padding: 0 14px; border: 0; border-radius: 6px;
      background: transparent; color: var(--primary); font: inherit; font-weight: 600; cursor: pointer; }
    .help, li { color: var(--muted); font-size: 15px; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 16px; }
    li { padding-left: 18px; text-indent: -18px; }
    li [aria-hidden] { display: inline-block; width: 14px; text-indent: 0; }
    .hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    .good { color: var(--good); }
    .help.error, li.error { color: var(--error); }
  `
})
export class PasswordField {
  readonly label = input('Password');
  readonly isNew = input(false);
  protected readonly id = `field-${++nextId}`;
  protected readonly rules = passwordRules;
  protected readonly control = inject(NgControl, { self: true });
  protected shown = false;
  protected value = '';
  private onChange: (value: string) => void = () => {};
  protected touch: () => void = () => {};

  constructor() {
    this.control.valueAccessor = {
      writeValue: (value: string) => { this.value = value ?? ''; },
      registerOnChange: (fn) => { this.onChange = fn; },
      registerOnTouched: (fn) => { this.touch = fn; }
    };
  }

  protected get failed(): boolean {
    return !!this.control.touched && !!this.control.invalid;
  }

  protected get help(): string {
    if (this.control.errors?.['server']) return this.control.errors['server'];
    return !this.isNew() && this.failed ? 'Enter your password.' : '';
  }

  protected change(event: Event): void {
    this.value = (event.target as HTMLInputElement).value;
    this.onChange(this.value);
  }
}
