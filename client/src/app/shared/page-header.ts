import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Page title and introduction. Content inside goes on the right. */
@Component({
  selector: 'app-page-header',
  imports: [RouterLink],
  template: `
    <div class="text">
      @if (backLink()) { <a class="back" [routerLink]="backLink()">&larr; {{ backText() }}</a> }
      <h1>{{ heading() }}</h1>
      @if (intro()) { <div class="muted">{{ intro() }}</div> }
    </div>
    <ng-content />
  `,
  styles: `
    :host { display: flex; gap: 16px; align-items: flex-end; justify-content: space-between; }
    .text { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
    .back { min-height: 32px; display: inline-flex; align-items: center; align-self: flex-start; font-weight: 600; }
    @media (max-width: 767px) { :host { flex-direction: column; align-items: flex-start; } }
  `
})
export class PageHeader {
  readonly heading = input.required<string>();
  readonly intro = input('');
  readonly backLink = input('');
  readonly backText = input('');
}
