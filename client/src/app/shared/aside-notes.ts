import { Component, input } from '@angular/core';

export interface AsideNote { title: string; text: string; line?: boolean }

/** Heading and short notes for the dark panel of a public page. */
@Component({
  selector: 'app-aside-notes',
  template: `
    <h2>{{ heading() }}</h2>
    @for (note of notes(); track note.title) {
      <div class="note" [class.line]="note.line"><div class="title">{{ note.title }}</div><div class="text">{{ note.text }}</div></div>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; }
    h2 { font-size: 26px; line-height: 1.25; }
    .note { display: flex; flex-direction: column; gap: 4px; }
    .line { padding-top: 20px; border-top: 1px solid var(--dark-line); }
    .title { font-weight: 600; }
    .text { color: var(--dark-muted); }
  `
})
export class AsideNotes {
  readonly heading = input.required<string>();
  readonly notes = input.required<AsideNote[]>();
}
