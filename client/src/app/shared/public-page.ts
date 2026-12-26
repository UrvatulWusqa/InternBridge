import { Component, input } from '@angular/core';

/** The frame around the login, sign-up and email link pages. */
@Component({
  selector: 'app-public-page',
  template: `
    <aside>
      <p class="brand">InternBridge</p>
      <p class="line">From company approval to the final result, for COMSATS Computer Science internships.</p>
    </aside>
    <main>
      <div class="content">
        <h1>{{ heading() }}</h1>
        @if (intro()) { <p class="page-intro">{{ intro() }}</p> }
        <ng-content />
      </div>
    </main>
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(260px, 2fr) 5fr; min-height: 100dvh; }
    aside { background: var(--ink); color: #fff; padding: 48px 32px; }
    .brand { font-size: 28px; font-weight: 500; margin-bottom: 8px; }
    .line { color: #c3cfe2; max-width: 32ch; }
    main { padding: 48px 24px; background: #fff; }
    .content { max-width: 560px; margin: 0 auto; }
    @media (max-width: 760px) {
      :host { grid-template-columns: 1fr; grid-template-rows: auto 1fr; }
      aside { padding: 20px 24px; }
      .brand { font-size: 22px; margin: 0; }
      .line { display: none; }
      main { padding: 28px 20px; }
    }
  `
})
export class PublicPage {
  readonly heading = input.required<string>();
  readonly intro = input('');
}
