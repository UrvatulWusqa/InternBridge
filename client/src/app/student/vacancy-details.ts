import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { PlacementService } from '../core/placement.service';
import { DayPipe } from '../shared/day';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { StatusBadge } from '../shared/status-badge';

@Component({
  imports: [RouterLink, DayPipe, ListState, PageHeader, Panel, StatusBadge],
  template: `
    <app-page-header [heading]="vacancy.value()?.title ?? 'Vacancy'" backLink="/student/vacancies" backText="Vacancies"
      [intro]="vacancy.value() ? vacancy.value()!.companyName + ' · ' + vacancy.value()!.mode : ''" />
    <app-list-state [loading]="vacancy.loading()" [error]="vacancy.error()" (retry)="vacancy.load()" />
    @if (vacancy.value(); as v) {
      <div class="with-side" style="--side: 320px">
        <div class="stack-wide">
          <app-panel heading="About the work">
            <div class="stack">
              <p class="text">{{ v.description }}</p>
              <dl class="facts">
                <div><dt>Seats</dt><dd>{{ v.seats }}</dd></div>
                <div><dt>Apply by</dt><dd>{{ v.deadline | day: 'd MMMM y' }}</dd></div>
                <div><dt>Category</dt><dd>{{ v.category }}</dd></div>
                <div><dt>Company</dt><dd>Approved by the Internship Office</dd></div>
              </dl>
            </div>
          </app-panel>
          <app-panel heading="Your application">
            <div class="stack">
              @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
              @if (v.applied) {
                <p>You applied to this vacancy. <a routerLink="/student/applications"><strong>See your applications</strong></a></p>
              } @else if (!ready()) {
                <p>Add your contact number and CV before you apply.</p>
                <div class="row"><a class="btn" routerLink="/student/profile">Complete your profile</a></div>
              } @else {
                <div class="row between">
                  <span><strong>CV:</strong> {{ profile.value()?.cvName }}</span>
                  <a routerLink="/student/profile"><strong>Change in profile</strong></a>
                </div>
                <p class="small">The company will see your profile, CV and contact number. You can withdraw until you accept an offer.</p>
                <div class="row"><button class="btn" type="button" [disabled]="saving()" (click)="apply(v._id)">{{ saving() ? 'Applying…' : 'Apply now' }}</button></div>
              }
            </div>
          </app-panel>
        </div>
        <app-panel [heading]="v.match ? 'Your match: ' + v.match.score + '%' : 'Required skills'">
          @if (v.match; as m) {
            <div class="stack" style="gap: 12px">
              <p>You have {{ v.requiredSkills.length - m.missing.length }} of the {{ v.requiredSkills.length }} required skills.</p>
              <ul class="skills">
                @for (skill of v.requiredSkills; track skill) {
                  <li><app-status-badge [status]="m.missing.includes(skill) ? 'Missing' : 'Have'" [tone]="m.missing.includes(skill) ? 'warn' : 'good'" /> {{ skill }}</li>
                }
              </ul>
              @if (m.missing.length) { <p class="small">You can still apply with a missing skill.</p> }
            </div>
          } @else { <p class="muted">None listed</p> }
        </app-panel>
      </div>
    }
  `,
  styles: `.skills { list-style: none; padding: 0; display: grid; gap: 8px; }`
})
export class VacancyDetails implements OnInit {
  private readonly placements = inject(PlacementService);
  private readonly router = inject(Router);
  /** From the address. */
  readonly id = input.required<string>();
  protected readonly vacancy = new Loader(() => this.placements.vacancy(this.id()));
  protected readonly profile = new Loader(() => this.placements.profile());
  protected readonly saving = signal(false);
  protected readonly error = signal('');

  ngOnInit(): void {
    this.vacancy.load();
    this.profile.load();
  }

  protected ready(): boolean {
    const profile = this.profile.value();
    return !profile || !!(profile.contact && profile.cvFile);
  }

  protected apply(id: string): void {
    this.saving.set(true);
    this.error.set('');
    this.placements.apply(id).subscribe({
      next: () => this.router.navigateByUrl('/student/applications'),
      error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); }
    });
  }
}
