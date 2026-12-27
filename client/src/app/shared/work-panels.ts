import { Component, inject, input } from '@angular/core';
import { Internship } from '../core/models';
import { FormCopies } from './form-copies';
import { Panel } from './panel';
import { StatusBadge } from './status-badge';
import { reviewBadge, submitted, workBadge } from './work';
import { WorkViewer } from './work-dialog';

/** Weekly logs and documents of one intern, for the supervisors and the officer. */
@Component({
  selector: 'app-work-panels',
  imports: [FormCopies, Panel, StatusBadge],
  template: `
    <div class="stack-wide">
      <app-panel heading="Weekly logs" [flush]="true">
        <table class="table">
          <thead><tr><th style="width: 30%">Week</th><th style="width: 35%">Site supervisor</th><th>Faculty</th></tr></thead>
          <tbody>
            @for (log of internship().logs; track log.week) {
              <tr>
                <th scope="row">@if (submitted(log)) { <button class="link" type="button" (click)="viewer.open(log)">Week {{ log.week }}</button> } @else { Week {{ log.week }} }</th>
                <td data-label="Site supervisor">@if (reviewBadge(log, 'siteReview'); as b) { <app-status-badge [status]="b.text" [tone]="b.tone" /> }</td>
                <td data-label="Faculty">@if (reviewBadge(log, 'facultyReview'); as b) { <app-status-badge [status]="b.text" [tone]="b.tone" /> }</td>
              </tr>
            }
          </tbody>
        </table>
      </app-panel>
      <app-panel heading="Documents">
        <div class="checks">
          @for (d of internship().documents; track d.title) {
            <div>
              @if (submitted(d)) { <button class="link" type="button" (click)="viewer.open(d)">{{ d.title }}</button> } @else { {{ d.title }} }
              <app-status-badge [status]="workBadge(d).text" [tone]="workBadge(d).tone" />
            </div>
          }
        </div>
      </app-panel>
      @if (internship().forms) { <app-panel heading="Forms from before the start"><app-form-copies [internship]="internship()" /></app-panel> }
    </div>
  `
})
export class WorkPanels {
  readonly internship = input.required<Internship>();
  protected readonly viewer = inject(WorkViewer);
  protected readonly submitted = submitted;
  protected readonly workBadge = workBadge;
  protected readonly reviewBadge = reviewBadge;
}
