import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicPage } from '../shared/public-page';

@Component({
  imports: [PublicPage, RouterLink],
  template: `
    <app-public-page heading="Page not found" intro="This address does not exist.">
      <a routerLink="/login">Go to the sign-in page</a>
    </app-public-page>
  `
})
export class NotFound {}
