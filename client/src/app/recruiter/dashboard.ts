import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { AuthService } from '../core/auth.service';
import { StatusBadge } from '../shared/status-badge';
import { companyStatusText } from './company-status-text';

@Component({
  imports: [RouterLink, MatButtonModule, StatusBadge],
  template: `
    <h1>Welcome, {{ auth.user()?.name }}</h1>
    @if (auth.user()?.company; as company) {
      <p class="page-intro">{{ company.name }}</p>
      <section class="panel">
        <h2>Company status <app-status-badge [status]="company.status" /></h2>
        <p>{{ statusText[company.status] }}</p>
        <a mat-stroked-button routerLink="/recruiter/company">Open company profile</a>
      </section>
    }
  `
})
export class RecruiterDashboard implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly statusText = companyStatusText;

  /** The officer may have changed the status since this person signed in. */
  ngOnInit(): void {
    this.auth.refresh().subscribe({ error: () => {} });
  }
}
