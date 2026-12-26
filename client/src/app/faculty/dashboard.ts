import { Component, inject } from '@angular/core';
import { AuthService } from '../core/auth.service';

@Component({
  template: `
    <h1>Welcome, {{ auth.user()?.name }}</h1>
    <p class="page-intro">You supervise the interns that the Internship Office assigns to you.</p>
    <section class="panel">
      <h2>Assigned interns</h2>
      <p class="muted">No interns are assigned to you yet.</p>
    </section>
  `
})
export class FacultyDashboard {
  protected readonly auth = inject(AuthService);
}
