import { Component, input } from '@angular/core';

/** The frame around the sign-in, sign-up and email link pages. Elements with `aside` go in the dark panel. */
@Component({
  selector: 'app-public-page',
  template: `
    <div class="brand">InternBridge</div>
    <main><div class="content" [style.max-width.px]="width()"><ng-content /></div></main>
    <aside [style.--width.px]="width()"><ng-content select="[aside]" /></aside>
  `,
  styles: `
    :host { display: grid; grid-template: auto 1fr / 380px minmax(0, 1fr); min-height: 100vh; background: #fff; }
    .brand { padding: 48px 48px 0; background: var(--panel-dark); color: #fff; font-size: 22px; font-weight: 700; }
    aside { grid-area: 2 / 1; padding: 40px 48px 48px; background: var(--panel-dark); color: #fff; display: flex; flex-direction: column; gap: 40px; }
    main { grid-area: 1 / 2 / 3; padding: 48px; display: flex; align-items: center; justify-content: center; }
    .content { width: 100%; display: flex; flex-direction: column; gap: 22px; }
    :host ::ng-deep h1 { font-size: 34px; }

    /* Tablets and phones: the name on top, then the form, and the notes below it. */
    @media (max-width: 1023px) {
      :host { grid-template: auto 1fr auto / minmax(0, 1fr); }
      .brand { padding: 18px 24px; font-size: 20px; }
      main { grid-area: 2 / 1; padding: 48px 24px; }
      aside { grid-area: 3 / 1; padding: 32px 24px; align-items: center; }
      aside ::ng-deep > * { width: 100%; max-width: var(--width); }
      aside:empty { display: none; }
    }
    @media (max-width: 767px) {
      .brand { padding: 16px; }
      main { padding: 32px 16px 40px; align-items: flex-start; }
      aside { padding: 28px 16px 32px; }
      :host ::ng-deep h1 { font-size: 28px; }
    }
  `
})
export class PublicPage {
  readonly width = input(460);
}
