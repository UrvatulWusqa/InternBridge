import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { MODES, Mode } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { ConfirmService } from '../shared/confirm-dialog';
import { today } from '../shared/day';
import { Field, InputDirective } from '../shared/field';
import { fullEmail, showServerErrors } from '../shared/form-errors';
import { firstName } from '../shared/greeting';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';

@Component({
  imports: [ReactiveFormsModule, RouterLink, Field, InputDirective, ListState, PageHeader, Panel],
  template: `
    <app-page-header [heading]="'Offer to ' + (application.value()?.student?.name ?? '')" [intro]="application.value()?.vacancy?.title ?? ''"
      backLink="/recruiter/applicants" backText="Applicants" />
    <app-list-state [loading]="application.loading()" [error]="application.error()" (retry)="application.load()" />
    @if (application.value()) {
      @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
      <div class="with-side">
        <app-panel heading="Internship details">
          <form class="stack" style="gap: 20px" [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <div class="two">
              <app-field label="Start date" hint="Today or later" [messages]="{ required: 'Choose the start date.' }"><input appInput type="date" [min]="today" formControlName="startDate" /></app-field>
              <app-field label="End date" hint="At least 6 weeks after the start" [messages]="{ required: 'Choose the end date.' }"><input appInput type="date" [min]="today" formControlName="endDate" /></app-field>
              <app-field label="Mode"><select appInput formControlName="mode">@for (m of modes; track m) { <option>{{ m }}</option> }</select></app-field>
              <app-field label="Hours a week" [messages]="{ required: 'Enter the hours.' }"><input appInput type="number" min="1" max="60" formControlName="hoursPerWeek" /></app-field>
            </div>
            <div class="two" formGroupName="siteSupervisor">
              <app-field label="Site supervisor" [messages]="{ required: 'Enter the name of the supervisor.' }"><input appInput formControlName="name" /></app-field>
              <app-field label="Supervisor job title" [messages]="{ required: 'Enter the job title.' }"><input appInput formControlName="designation" /></app-field>
              <app-field label="Supervisor email" [messages]="{ required: 'Enter the email.' }"><input appInput type="email" formControlName="email" /></app-field>
            </div>
            <div class="row">
              <button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Sending…' : 'Send offer' }}</button>
              <a class="btn btn-outline" routerLink="/recruiter/applicants">Cancel</a>
            </div>
          </form>
        </app-panel>
        <app-panel heading="What happens next">
          <div class="stack" style="gap: 12px">
            <p>{{ name() }} accepts or declines.</p>
            <p>After accepting, the seat is held and the Internship Office reviews the placement.</p>
            <p>You cannot change these details after sending.</p>
          </div>
        </app-panel>
      </div>
    }
  `
})
export class MakeOffer implements OnInit {
  private readonly placements = inject(PlacementService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);
  private readonly user = inject(AuthService).user;
  readonly id = input.required<string>();
  protected readonly modes = MODES;
  protected readonly today = today();
  protected readonly application = new Loader(() => this.placements.application(this.id()));
  protected readonly name = computed(() => firstName(this.application.value()?.student?.name));
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  private readonly builder = inject(NonNullableFormBuilder);
  protected readonly form = this.builder.group({
    startDate: ['', Validators.required], endDate: ['', Validators.required], mode: 'On-site' as Mode,
    hoursPerWeek: [40, [Validators.required, Validators.min(1), Validators.max(60)]],
    siteSupervisor: this.builder.group({
      name: [this.user()?.name ?? '', Validators.required], designation: ['', Validators.required],
      email: [this.user()?.email ?? '', [Validators.required, fullEmail]]
    })
  });

  ngOnInit(): void { this.application.load(); }

  protected submit(confirmExtraOffer = false): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    const { vacancy } = this.application.value()!;
    this.placements.setApplicationStatus(this.id(), { status: 'Offered', offer: this.form.getRawValue(), confirmExtraOffer }).subscribe({
      next: () => this.router.navigate(['/recruiter/applicants'], { queryParams: { vacancy: vacancy.id } }),
      error: (error: ApiError) => {
        this.saving.set(false);
        if (error.code === 'CONFIRM_EXTRA_OFFER') return this.askExtra(error.message);
        this.error.set(error.message);
        showServerErrors(this.form, error, 'offer.');
      }
    });
  }

  private askExtra(message: string): void {
    this.confirm.ask({ title: 'Send more offers than free seats?', text: [`${message}.`], confirm: 'Send offer anyway' })
      .subscribe(() => this.submit(true));
  }
}
