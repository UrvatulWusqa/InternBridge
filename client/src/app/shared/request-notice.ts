import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Company, RequestItem } from '../core/models';

/** The items that the company has to answer now. Requests from before the list existed have none. */
export const requestedItems = (company: Company | null | undefined): RequestItem[] =>
  (company?.status === 'More info needed' && company.reviewHistory.at(-1)?.items) || [];

export const itemTitle = ({ label, detail }: RequestItem): string => (detail ? `${label}: ${detail}` : label);

/** Tells a company exactly what the Internship Office asked for. */
@Component({
  selector: 'app-request-notice',
  imports: [RouterLink],
  template: `
    <div class="notice warn" role="status">
      <strong>The Internship Office needs more information.</strong>
      @if (items().length) {
        <ul>@for (item of items(); track item.key) { <li><strong>{{ title(item) }}</strong>@if (item.note) { <div class="text">{{ item.note }}</div> }</li> }</ul>
      } @else {
        <p class="text">{{ company().reviewHistory.at(-1)?.comment }}</p>
        <p>Update your company details and document, then send them for review.</p>
      }
      @if (link()) { <a class="btn" routerLink="/recruiter/company">Answer the request</a> }
    </div>
  `,
  styles: `.notice { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; } ul { margin: 0; padding-left: 20px; display: grid; gap: 8px; }`
})
export class RequestNotice {
  readonly company = input.required<Company>();
  /** Shown on pages other than the company profile. */
  readonly link = input(false);
  protected readonly title = itemTitle;
  protected readonly items = computed(() => requestedItems(this.company()));
}
