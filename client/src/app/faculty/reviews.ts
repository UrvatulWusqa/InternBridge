import { Component, OnInit, computed, inject, input } from '@angular/core';
import { PlacementService } from '../core/placement.service';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { ReviewQueue } from '../shared/review-queue';
import { waitingFor } from '../shared/work';

@Component({
  imports: [ListState, PageHeader, ReviewQueue],
  template: `
    <app-page-header heading="Reviews" [intro]="count() + ' waiting for you'" />
    <app-list-state [loading]="!list.value() && list.loading()" [error]="list.error()" (retry)="list.load()" />
    @if (list.value(); as internships) { <app-review-queue [internships]="internships" [first]="item()" (reviewed)="list.load()" /> }
  `
})
export class Reviews implements OnInit {
  private readonly placements = inject(PlacementService);
  /** From ?item= in the address. */
  readonly item = input<string>();
  protected readonly list = new Loader(() => this.placements.internships());
  protected readonly count = computed(() => waitingFor('faculty', this.list.value() ?? []).length);

  ngOnInit(): void { this.list.load(); }
}
