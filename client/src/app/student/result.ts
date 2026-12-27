import { Component, OnInit, computed, inject } from '@angular/core';
import { PlacementService } from '../core/placement.service';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { StatusBadge } from '../shared/status-badge';
import { NoWork } from './no-work';

@Component({
  imports: [ListState, NoWork, PageHeader, Panel, StatusBadge],
  template: `
    <app-page-header heading="Internship result" [intro]="i()?.result ? i()!.role + ' at ' + i()!.companyName : ''" />
    <app-list-state [loading]="internship.loading()" [error]="internship.error()" (retry)="internship.load()" />
    @if (i()?.result; as r) {
      <app-panel>
        <div class="stack">
          <div class="row"><span class="total">{{ r.total }}</span>
            <div class="stack" style="gap: 6px"><strong>out of 100</strong><app-status-badge [status]="i()!.status === 'Passed' ? 'Pass' : 'Fail'" [tone]="i()!.status === 'Passed' ? 'good' : 'bad'" /></div></div>
          <p class="small">You need at least 60 marks to pass.</p>
        </div>
      </app-panel>
      <app-panel heading="How your marks add up" [flush]="true">
        <table class="table">
          <thead><tr><th style="width: 28%">Evaluator</th><th>Based on</th><th class="number" style="width: 16%">Marks</th></tr></thead>
          <tbody>@for (row of rows(); track row.who) { <tr><th scope="row">{{ row.who }}</th><td data-label="Based on">{{ row.basis }}</td><td data-label="Marks" class="number">{{ row.marks }}</td></tr> }</tbody>
        </table>
      </app-panel>
      @if (comments().length) {
        <app-panel heading="Supervisor comments">
          <div class="stack">@for (c of comments(); track c.who) { <div><strong>{{ c.who }}</strong><p class="text">{{ c.text }}</p></div> }</div>
        </app-panel>
      }
    } @else if (!internship.loading() && !internship.error()) { <app-no-work text="Your result appears here when all marks are in." /> }
  `,
  styles: `.total { font-size: 56px; font-weight: 700; line-height: 1; margin-right: 8px; }`
})
export class Result implements OnInit {
  private readonly placements = inject(PlacementService);
  protected readonly internship = new Loader(() => this.placements.myInternship());
  protected readonly i = computed(() => this.internship.value());
  protected readonly rows = computed(() => {
    const { result, evaluations } = this.i()!;
    const faculty = evaluations.faculty!.scores!;
    const office = evaluations.office!.scores!;
    return [
      { who: 'Company', basis: 'Evaluation after the internship', marks: `${result!.company} / 40` },
      { who: 'Faculty supervisor', basis: `Final report ${faculty['finalReport']}, logs and progress reports ${faculty['logsAndProgress']}`, marks: `${result!.faculty} / 40` },
      { who: 'Internship Office', basis: `Proposal ${office['proposal']}, weekly logs ${office['weeklyLogs']}, final report ${office['finalReport']}`, marks: `${result!.office} / 20` }
    ];
  });
  protected readonly comments = computed(() => {
    const { evaluations, siteSupervisor, facultySupervisor, companyName } = this.i()!;
    return [
      { who: `${siteSupervisor.name}, ${companyName}`, text: evaluations.company?.comments },
      { who: `${facultySupervisor?.name}, faculty supervisor`, text: evaluations.faculty?.comments }
    ].filter((c) => c.text);
  });

  ngOnInit(): void { this.internship.load(); }
}
