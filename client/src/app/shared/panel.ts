import { Component, input } from '@angular/core';

/** A white box with an optional heading. `flush` lets a table reach the edges. Put `panelAction` on an element for the heading row. */
@Component({
  selector: 'app-panel',
  template: `
    @if (heading()) {
      <div class="head"><h2>{{ heading() }}</h2><ng-content select="[panelAction]" /></div>
    }
    <div [class.body]="!flush()"><ng-content /></div>
  `,
  styles: `
    :host { display: block; background: #fff; border: 1px solid var(--line); border-radius: 10px; min-width: 0; overflow: hidden; }
    .head { padding: 16px 20px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; border-bottom: 1px solid var(--line); }
    .body { padding: 20px; }
    @media (max-width: 767px) { .head { padding: 14px 16px; } .body { padding: 16px; } }
  `
})
export class Panel {
  readonly heading = input('');
  readonly flush = input(false);
}
