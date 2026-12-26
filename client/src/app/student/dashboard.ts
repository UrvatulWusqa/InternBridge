import { Component, inject } from '@angular/core';
import { AuthService } from '../core/auth.service';

@Component({
  template: `
    <h1>Welcome, {{ auth.user()?.name }}</h1>
    <p class="page-intro">Your account is confirmed for {{ auth.user()?.registrationNo }}.</p>
    <section class="panel">
      <h2>What comes next</h2>
      <p>Vacancies and self-arranged placement requests are not open yet. They will appear here.</p>
    </section>
  `
})
export class StudentDashboard {
  protected readonly auth = inject(AuthService);
}
