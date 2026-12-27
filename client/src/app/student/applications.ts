import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { ExtrasService } from '../core/extras.service';
import { Application } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { ConfirmService } from '../shared/confirm-dialog';
import { DayPipe, TimePipe } from '../shared/day';
import { isWebLink } from '../shared/form-errors';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { StatusBadge, Tone } from '../shared/status-badge';

const OPEN = ['Applied', 'Shortlisted', 'Interview'];

@Component({
  imports: [DatePipe, RouterLink, DayPipe, TimePipe, ListState, PageHeader, Panel, StatusBadge],
  template: `
    <app-page-header heading="Applications" [intro]="intro()" />
    @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
    @for (a of offers(); track a.id) {
      <app-panel [heading]="'Offer from ' + a.companyName">
        <app-status-badge panelAction status="Offered" />
        <div class="stack">
          <dl class="facts">
            <div><dt>Role</dt><dd>{{ a.vacancy.title }}</dd></div>
            <div><dt>Mode</dt><dd>{{ a.offer?.mode }}, {{ a.offer?.hoursPerWeek }} hours a week</dd></div>
            <div><dt>Dates</dt><dd>{{ a.offer?.startDate | day: 'd MMMM y' }} to {{ a.offer?.endDate | day: 'd MMMM y' }}</dd></div>
            <div><dt>Site supervisor</dt><dd>{{ a.offer?.siteSupervisor?.name }}, {{ a.offer?.siteSupervisor?.designation }}</dd></div>
          </dl>
          <div class="notice warn">Accepting this offer withdraws your other open applications. The Internship Office must then approve the placement.</div>
          <div class="row">
            <button class="btn" type="button" [disabled]="saving()" (click)="accept(a)">Accept offer</button>
            <button class="btn btn-danger" type="button" [disabled]="saving()" (click)="decline(a)">Decline</button>
          </div>
        </div>
      </app-panel>
    }
    @if (interviews.value()?.length) {
      <app-panel heading="Your interviews">
        <div class="stack">
          @for (i of interviews.value(); track i.id) {
            <div><strong>{{ i.date | day: 'EEEE, d MMMM' }}, {{ i.start | time }} to {{ i.end | time }}</strong>
              <div>{{ i.vacancyTitle }} at {{ i.companyName }}</div>
              <div class="text">{{ i.mode }}: @if (isWebLink(i.locationOrLink)) { <a [href]="i.locationOrLink" target="_blank" rel="noopener noreferrer">{{ i.locationOrLink }}</a> } @else { {{ i.locationOrLink }} }</div></div>
          }
        </div>
      </app-panel>
    }
    <app-panel heading="All applications" [flush]="true">
      <app-list-state [loading]="list.loading()" [error]="list.error()" [empty]="!list.value()?.length" emptyText="You have not applied to a vacancy yet." (retry)="list.load()" />
      @if (list.value()?.length) {
        <table class="table">
          <thead><tr><th style="width: 40%">Vacancy</th><th style="width: 20%">Applied</th><th style="width: 20%">Status</th><th></th></tr></thead>
          <tbody>
            @for (a of list.value(); track a.id) {
              <tr>
                <th scope="row"><a class="plain" [routerLink]="['/student/vacancies', a.vacancy.id]">{{ a.vacancy.title }}</a><div class="sub">{{ a.companyName }}</div></th>
                <td data-label="Applied">{{ a.appliedAt | date: 'd MMM y' }}</td>
                <td data-label="Status"><app-status-badge [status]="a.status" [tone]="tone(a)" /></td>
                <td>@if (canWithdraw(a)) { <button class="link" type="button" [disabled]="saving()" [attr.aria-label]="'Withdraw from ' + a.vacancy.title" (click)="withdraw(a)">Withdraw</button> }</td>
              </tr>
            }
          </tbody>
        </table>
      }
    </app-panel>
  `,
  styles: `.plain { color: inherit; text-decoration: none; } .plain:hover { text-decoration: underline; }`
})
export class Applications implements OnInit {
  private readonly placements = inject(PlacementService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);
  protected readonly list = new Loader(() => this.placements.applications());
  private readonly extras = inject(ExtrasService);
  protected readonly interviews = new Loader(() => this.extras.interviews());
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly offers = computed(() => (this.list.value() ?? []).filter((a) => a.status === 'Offered'));
  protected readonly intro = computed(() => {
    const count = this.offers().length;
    return count ? `You have ${count === 1 ? 'one offer' : `${count} offers`} to answer.` : 'Follow the vacancies you applied to.';
  });

  ngOnInit(): void {
    this.list.load();
    this.interviews.load();
  }

  protected readonly isWebLink = isWebLink;

  protected canWithdraw(a: Application): boolean { return OPEN.includes(a.status); }
  /** A refusal by a company is normal news here, so it is not shown in red. */
  protected tone(a: Application): Tone | undefined { return a.status === 'Rejected' ? 'neutral' : undefined; }

  protected accept(a: Application): void {
    this.confirm.ask({
      title: `Accept the offer from ${a.companyName}?`,
      text: ['Your other open applications will be withdrawn. You cannot undo this.'], confirm: 'Accept offer'
    }).subscribe(() => this.change(a, 'Accepted'));
  }

  protected decline(a: Application): void {
    this.confirm.ask({
      title: `Decline the offer from ${a.companyName}?`, text: ['You cannot apply to this vacancy again.'], confirm: 'Decline offer', danger: true
    }).subscribe(() => this.change(a, 'Declined'));
  }

  protected withdraw(a: Application): void {
    this.confirm.ask({
      title: `Withdraw from ${a.vacancy.title}?`, text: ['You cannot apply to this vacancy again.'], confirm: 'Withdraw application', danger: true
    }).subscribe(() => this.change(a, 'Withdrawn'));
  }

  private change(a: Application, status: string): void {
    this.saving.set(true);
    this.error.set('');
    this.placements.setApplicationStatus(a.id, { status }).subscribe({
      next: () => {
        this.saving.set(false);
        if (status === 'Accepted') this.router.navigateByUrl('/student/internship');
        else this.list.load();
      },
      error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); this.list.load(); }
    });
  }
}
