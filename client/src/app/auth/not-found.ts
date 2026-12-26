import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicPage } from '../shared/public-page';

@Component({
  imports: [PublicPage, RouterLink],
  template: `
    <app-public-page>
      <div class="stack" style="gap: 6px"><h1>Page not found</h1><div class="muted">This address does not exist.</div></div>
      <a class="btn" routerLink="/login">Go to sign in</a>
    </app-public-page>
  `
})
export class NotFound {}
