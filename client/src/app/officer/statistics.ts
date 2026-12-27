import { Component, OnInit, inject, signal } from '@angular/core';
import { ExtrasService } from '../core/extras.service';
import { BarChart } from '../shared/bar-chart';
import { Field, InputDirective } from '../shared/field';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';

@Component({
  imports: [BarChart, Field, InputDirective, ListState, PageHeader, Panel],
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
        <app-panel heading="Internships by status"><app-bar-chart label="Internships by status" [bars]="s.byStatus" /></app-panel>
        <div class="two">
          <app-panel heading="By company"><app-bar-chart label="Internships by company" [bars]="s.byCompany" /></app-panel>
          <app-panel heading="By mode"><app-bar-chart label="Internships by mode" [bars]="s.byMode" /></app-panel>
        </div>
      } @else { <app-panel><p class="muted">No placement has been approved yet.</p></app-panel> }
    }
  `
})
export class StatisticsPage implements OnInit {
  private readonly extras = inject(ExtrasService);
  protected readonly term = signal('');
  protected readonly stats = new Loader(() => this.extras.statistics(this.term()));

  ngOnInit(): void { this.stats.load(); }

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
