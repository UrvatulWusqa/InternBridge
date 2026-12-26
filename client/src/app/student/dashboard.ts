import { Component, computed, inject } from '@angular/core';
import { AuthService } from '../core/auth.service';
import { firstName } from '../shared/greeting';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { Steps } from '../shared/steps';

@Component({
  imports: [PageHeader, Panel, Steps],
  template: `
    <app-page-header [heading]="'Welcome back, ' + name()" [intro]="auth.user()?.registrationNo ?? ''" />
    <app-panel heading="Internship progress">
      <div class="stack">
        <app-steps label="Internship progress" [current]="-1"
          [steps]="['Approved', 'Supervisor assigned', 'Agreement', 'Active', 'Documents due', 'Evaluation', 'Result']" />
        <p class="small">You have no internship yet. Vacancies and self-arranged requests will open here.</p>
      </div>
    </app-panel>
  `
})
export class StudentDashboard {
  protected readonly auth = inject(AuthService);
  protected readonly name = computed(() => firstName(this.auth.user()?.name));
}
