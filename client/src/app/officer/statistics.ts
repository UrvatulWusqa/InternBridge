import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ExtrasService } from '../core/extras.service';
import { MODES } from '../core/models';
import { Count, CountChart } from '../shared/count-chart';
import { Field, InputDirective } from '../shared/field';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';

/** In the order that an internship goes through them, so the chart reads from left to right. */
const STATUSES = ['Awaiting supervisor', 'Awaiting agreement', 'Active', 'Documents due', 'Under evaluation', 'Passed', 'Failed'];
/** Every status belongs to one stage, so the four numbers add up to the total. */
const STAGES = [
  { label: 'Not started yet', text: 'Waiting for a supervisor, forms or the start date', statuses: STATUSES.slice(0, 2) },
  { label: 'Running', text: 'Working at the company now', statuses: ['Active'] },
  { label: 'Finishing', text: 'Ended, with documents or marks open', statuses: STATUSES.slice(3, 5) },
  { label: 'Completed', text: 'The result is ready', statuses: STATUSES.slice(5) }
];
const MOST_COMPANIES = 8;

@Component({
  imports: [CountChart, Field, InputDirective, ListState, PageHeader, Panel],
  template: `
    <app-page-header heading="Statistics" [intro]="intro()">
      <app-field label="Term" style="width: 220px; max-width: 100%">
        <select appInput #chosen (change)="choose(chosen.value)">
          <option value="">All terms</option>
          @for (t of stats.value()?.terms; track t) { <option [value]="t" [selected]="t === term()">{{ t }}</option> }
        </select>
      </app-field>
    </app-page-header>
    <app-list-state [loading]="!stats.value() && stats.loading()" [error]="stats.error()" (retry)="stats.load()" />
    @if (stats.value(); as s) {
      @if (s.total) {
        <div class="cards" style="align-items: stretch">
          @for (stage of stages(); track stage.label) {
            <app-panel><div class="stack" style="gap: 6px"><p>{{ stage.label }}</p><div class="count">{{ stage.count }}</div><p class="small">{{ stage.text }}</p></div></app-panel>
          }
        </div>
        <app-panel heading="Internships by status"><app-count-chart kind="columns" label="Internships by status" [items]="byStatus()" /></app-panel>
        <div class="two">
          <app-panel heading="By company"><app-count-chart kind="bars" label="Internships by company" [items]="byCompany()" /></app-panel>
          <app-panel heading="By mode"><app-count-chart kind="doughnut" label="Internships by mode" [items]="byMode()" /></app-panel>
        </div>
      } @else { <app-panel><p class="muted">No placement has been approved yet.</p></app-panel> }
    }
  `
})
export class StatisticsPage implements OnInit {
  private readonly extras = inject(ExtrasService);
  protected readonly term = signal('');
  protected readonly stats = new Loader(() => this.extras.statistics(this.term()));

  protected readonly byStatus = computed(() => STATUSES.map((label) => ({ label, count: this.count(this.stats.value()?.byStatus, label) })));
  protected readonly stages = computed(() => STAGES.map(({ statuses, ...stage }) =>
    ({ ...stage, count: this.byStatus().filter((s) => statuses.includes(s.label)).reduce((sum, s) => sum + s.count, 0) })));
  /** Each mode keeps its colour, also when another one has no internships. */
  protected readonly byMode = computed(() => MODES.map((label, i) =>
    ({ label, count: this.count(this.stats.value()?.byMode, label), color: `--chart-${i + 1}` })));
  /** The list arrives with the largest first. A long tail becomes one bar. */
  protected readonly byCompany = computed(() => {
    const all = this.stats.value()?.byCompany ?? [];
    if (all.length <= MOST_COMPANIES) return all;
    const rest = all.slice(MOST_COMPANIES - 1);
    return [...all.slice(0, MOST_COMPANIES - 1), { label: `${rest.length} other companies`, count: rest.reduce((sum, c) => sum + c.count, 0) }];
  });

  ngOnInit(): void { this.stats.load(); }

  private count(list: Count[] | undefined, label: string): number { return list?.find((item) => item.label === label)?.count ?? 0; }

  protected intro(): string {
    const stats = this.stats.value();
    if (!stats) return '';
    return `${stats.total} approved ${stats.total === 1 ? 'internship' : 'internships'}${stats.term ? ` starting in ${stats.term}` : ''}`;
  }

  protected choose(term: string): void {
    this.term.set(term);
    this.stats.load();
  }
}
