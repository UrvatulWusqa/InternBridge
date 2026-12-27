import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** The dark panel at the top of a dashboard with the one thing to do next. More lines can go inside. */
@Component({
  selector: 'app-next-task',
  imports: [RouterLink],
  template: `
    <div><h2>{{ heading() }}</h2><p>{{ text() }}</p><ng-content /></div>
    @if (link()) { <a class="btn btn-accent" [routerLink]="link()">{{ action() }}</a> }
  `,
  styles: `
    :host { padding: 22px 24px; border-radius: 10px; background: var(--panel-dark); color: #fff; display: flex; gap: 24px;
      align-items: center; justify-content: space-between; }
    h2 { margin-bottom: 4px; font-size: 21px; }
    p { color: var(--dark-muted); }
    a:focus-visible { outline-color: #fff; }
    @media (max-width: 767px) { :host { padding: 20px 16px; flex-direction: column; align-items: flex-start; gap: 16px; } }
  `
})
export class NextTask {
  readonly heading = input.required<string>();
  readonly text = input('');
  readonly link = input('');
  readonly action = input('');
}
