import { Component, input } from '@angular/core';

/** A row of steps with a bar above each. Steps up to `current` are filled. Use -1 when nothing has started. */
@Component({
  selector: 'app-steps',
  template: `
    <ol [attr.aria-label]="label()" [style.--count]="steps().length">
      @for (step of steps(); track step; let i = $index) {
        <li [class.current]="i === current()" [attr.aria-current]="i === current() ? 'step' : null">
          <span aria-hidden="true" [class.done]="i <= current()"></span>{{ step }}
        </li>
      }
    </ol>
  `,
  styles: `
    ol { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(var(--count), minmax(0, 1fr)); gap: 10px; }
    li { display: flex; flex-direction: column; gap: 8px; font-size: 15px; color: var(--muted); }
    .current { font-weight: 700; color: var(--text); }
    span { height: 6px; border-radius: 3px; background: var(--line); }
    .done { background: var(--primary); }
    /* Phones: one step per line, with a short bar in front. */
    @media (max-width: 767px) { ol { grid-template-columns: 1fr; gap: 8px; } li { flex-direction: row; align-items: center; gap: 12px; } span { width: 28px; flex: none; } }
  `
})
export class Steps {
  readonly steps = input.required<string[]>();
  readonly current = input.required<number>();
  readonly label = input('Progress');
}
