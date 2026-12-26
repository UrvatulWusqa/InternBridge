import { Component, OnInit, computed, inject } from '@angular/core';
import { AuthService } from '../core/auth.service';
import { firstName, greeting } from '../shared/greeting';
import { NextTask } from '../shared/next-task';
import { PageHeader } from '../shared/page-header';
import { companyStatusText } from './company-status-text';

@Component({
  imports: [NextTask, PageHeader],
  template: `
    <app-page-header [heading]="heading()" [intro]="auth.user()?.company?.name ?? ''" />
    @if (status(); as s) {
      <app-next-task [heading]="s.title.slice(0, -1)" [text]="s.text" link="/recruiter/company" [action]="s.action" />
    }
  `
})
export class RecruiterDashboard implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly heading = computed(() => `${greeting()}, ${firstName(this.auth.user()?.name)}`);
  protected readonly status = computed(() => {
    const company = this.auth.user()?.company;
    return company ? companyStatusText[company.status] : null;
  });

  /** The officer may have changed the status since this person signed in. */
  ngOnInit(): void {
    this.auth.refresh().subscribe({ error: () => {} });
  }
}
