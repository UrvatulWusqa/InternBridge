import { Component, input } from '@angular/core';

/** The frame around the sign-in, sign-up and email link pages. Elements with `aside` go in the dark panel. */
@Component({
  selector: 'app-public-page',
  template: `
    <aside>
      <div class="brand">InternBridge</div>
      <ng-content select="[aside]" />
    </aside>
    <main><div class="content" [style.max-width.px]="width()"><ng-content /></div></main>
  `,
  styles: `
    :host { display: grid; grid-template-columns: 380px minmax(0, 1fr); min-height: 100vh; background: #fff; }
    aside { padding: 48px; background: var(--panel-dark); color: #fff; display: flex; flex-direction: column; gap: 40px; }
    .brand { font-size: 22px; font-weight: 700; }
    main { padding: 48px; display: flex; align-items: center; justify-content: center; }
    .content { width: 100%; display: flex; flex-direction: column; gap: 22px; }
    :host ::ng-deep h1 { font-size: 34px; }
  `
})
export class PublicPage {
  readonly width = input(460);
}
