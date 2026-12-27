import { Component, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { debounceTime } from 'rxjs';
import { MODES } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { DayPipe } from '../shared/day';
import { Field, InputDirective } from '../shared/field';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { StatusBadge } from '../shared/status-badge';
import { matchTone } from '../shared/work';

@Component({
  imports: [ReactiveFormsModule, RouterLink, DayPipe, Field, InputDirective, ListState, PageHeader, Panel, StatusBadge],
  template: `
    <app-page-header heading="Find an internship" intro="Only companies approved by the Internship Office are listed." />
    <app-panel>
      <form class="filters" [formGroup]="filters">
        <app-field label="Search"><input appInput type="search" formControlName="search" /></app-field>
        <app-field label="Mode">
          <select appInput formControlName="mode"><option value="">Any mode</option>@for (m of modes; track m) { <option>{{ m }}</option> }</select>
        </app-field>
        <app-field label="Sort by">
          <select appInput formControlName="sort"><option value="match">Best match</option><option value="closing">Closing soon</option><option value="newest">Newest</option></select>
        </app-field>
      </form>
    </app-panel>
    <div class="row between">
      <strong aria-live="polite">{{ list.value()?.length ?? 0 }} {{ list.value()?.length === 1 ? 'vacancy' : 'vacancies' }}</strong>
      <a routerLink="self-arranged"><strong>Arranged your own internship?</strong></a>
    </div>
    <app-list-state [loading]="list.loading()" [error]="list.error()" (retry)="list.load()" />
    @for (v of list.value(); track v._id) {
      <app-panel>
        <div class="stack" style="gap: 10px">
          <div class="row between">
            <h2 class="title">{{ v.title }}</h2>
            <div class="row" style="gap: 8px">
              @if (v.applied) { <app-status-badge status="Applied" /> }
              @if (v.match; as m) { <app-status-badge [status]="m.score + '% match'" [tone]="matchTone(m.score)" /> }
            </div>
          </div>
          <div class="small">{{ v.companyName }} · {{ v.mode }}</div>
          @if (v.requiredSkills.length) { <p><strong>Needs:</strong> {{ v.requiredSkills.join(', ') }}</p> }
          @if (v.match?.missing?.length) { <p class="small">{{ v.match!.missing.length === 1 ? 'Missing skill' : 'Missing skills' }}: {{ v.match!.missing.join(', ') }}</p> }
          <div class="row between">
            <a class="link" [routerLink]="v._id" [attr.aria-label]="'View ' + v.title">{{ v.applied ? 'View' : 'View and apply' }}</a>
            <span class="small">Apply by {{ v.deadline | day: 'd MMMM y' }}</span>
          </div>
        </div>
      </app-panel>
    } @empty {
      @if (list.value()) { <app-panel><p class="muted">No open vacancy matches. Try other words, or check again later.</p></app-panel> }
    }
  `,
  styles: `
    .filters { display: grid; grid-template-columns: 1.75fr 1fr 1fr; gap: 16px; } .title { font-size: 20px; }
    @media (max-width: 767px) { .filters { grid-template-columns: minmax(0, 1fr); } }
  `
})
export class VacancyList implements OnInit {
  private readonly placements = inject(PlacementService);
  protected readonly modes = MODES;
  protected readonly matchTone = matchTone;
  protected readonly filters = inject(NonNullableFormBuilder).group({ search: '', mode: '', sort: 'match' });
  protected readonly list = new Loader(() => this.placements.vacancies(this.filters.getRawValue()));

  constructor() {
    this.filters.valueChanges.pipe(debounceTime(300), takeUntilDestroyed()).subscribe(() => this.list.load());
  }

  ngOnInit(): void { this.list.load(); }
}
