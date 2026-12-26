import { Component, input } from '@angular/core';

/** A row of steps with a bar above each. Steps up to `current` are filled. Use -1 when nothing has started. */
@Component({
  selector: 'app-steps',
  template: `
    <ol [attr.aria-label]="label()" [style.grid-template-columns]="'repeat(' + steps().length + ', minmax(0, 1fr))'">
      @for (step of steps(); track step; let i = $index) {
        <li [class.current]="i === current()" [attr.aria-current]="i === current() ? 'step' : null">
          <span aria-hidden="true" [class.done]="i <= current()"></span>{{ step }}
        </li>
      }
    </ol>
  `,
  styles: `
    ol { list-style: none; padding: 0; display: grid; gap: 10px; }
    li { display: flex; flex-direction: column; gap: 8px; font-size: 15px; color: var(--muted); }
    .current { font-weight: 700; color: var(--text); }
    span { height: 6px; border-radius: 3px; background: var(--line); }
    .done { background: var(--primary); }
  `
})
export class Steps {
  readonly steps = input.required<string[]>();
  readonly current = input.required<number>();
  readonly label = input('Progress');
}
