import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { ApiError } from '../core/api.service';
import { Internship } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { Agreement } from '../shared/agreement';
import { ConfirmService } from '../shared/confirm-dialog';
import { DayPipe, lengthText } from '../shared/day';
import { Field, InputDirective } from '../shared/field';
import { showServerErrors } from '../shared/form-errors';
import { FormCopies } from '../shared/form-copies';
import { ListState } from '../shared/list-state';
import { Loader } from '../shared/loader';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';
import { ReviewHistory } from '../shared/review-history';
import { StatusBadge } from '../shared/status-badge';
import { hasWork } from '../shared/work';
import { WorkPanels } from '../shared/work-panels';

const BEFORE_START = ['Pending approval', 'Awaiting supervisor', 'Awaiting agreement'];

@Component({
  imports: [Agreement, FormCopies, WorkPanels, ReactiveFormsModule, DayPipe, Field, InputDirective, ListState, PageHeader, Panel, ReviewHistory, StatusBadge],
  template: `
    <app-page-header [heading]="'Placement: ' + (placement()?.student?.name ?? '')" backLink="/officer/placements" backText="Placements"
      [intro]="placement() ? placement()!.student.registrationNo + ' · ' + placement()!.student.program : ''">
      @if (placement(); as p) { <app-status-badge [status]="p.status" /> }
    </app-page-header>
    <app-list-state [loading]="loading()" [error]="loadError()" (retry)="load()" />
    @if (placement(); as p) {
      @if (message()) { <div class="notice good" role="status">{{ message() }}</div> }
      @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
      <div class="with-side" style="--side: 300px">
        <div class="stack-wide">
          <app-panel heading="Internship">
            <div class="stack">
              <dl class="facts">
                <div><dt>Company</dt><dd>{{ p.companyName }}</dd></div>
                <div><dt>Role</dt><dd>{{ p.role }}</dd></div>
                <div><dt>Dates</dt><dd>{{ p.startDate | day: 'd MMMM y' }} to {{ p.endDate | day: 'd MMMM y' }}</dd></div>
                <div><dt>Length</dt><dd>{{ length(p.days) }}</dd></div>
                <div><dt>Mode</dt><dd>{{ p.mode }}, {{ p.hoursPerWeek }} hours a week</dd></div>
                <div><dt>Site supervisor</dt><dd>{{ p.siteSupervisor.name }}</dd></div>
              </dl>
              @if (p.description) { <div><div class="small">Work</div><p class="text">{{ p.description }}</p></div> }
            </div>
          </app-panel>
          @if (p.host; as h) {
            <app-panel heading="Host company">
              <app-status-badge panelAction status="Self-arranged" />
              <div class="stack" [formGroup]="form">
                @if (h.freeEmail) { <div class="notice warn"><strong>Check this email.</strong> The contact uses a personal address. This person will evaluate the student, so confirm it another way.</div> }
                <dl class="facts">
                  <div><dt>Contact</dt><dd>{{ h.contactName }}</dd></div>
                  <div><dt>Contact email</dt><dd>{{ h.contactEmail }}</dd></div>
                  <div><dt>Website</dt><dd>{{ h.website || 'Not given' }}</dd></div>
                </dl>
                @if (pending()) {
                  <div class="two">
                    <app-field label="Number type"><select appInput formControlName="registrationType"><option>SECP</option><option>NTN</option></select></app-field>
                    <app-field [label]="form.controls.registrationType.value + ' number'"><input appInput formControlName="registrationNo" /></app-field>
                  </div>
                  <p class="small">Check the company in the official register first. Approving the placement also approves the company and invites the contact.</p>
                }
              </div>
            </app-panel>
          }
          @if (p.status === 'Awaiting agreement') { <app-agreement [internship]="p" [stacked]="true" (accepted)="placement.set($event)" /> }
          @if (hasWork(p)) { <app-work-panels [internship]="p" /> }
          @if (canAssign()) {
            <app-panel heading="Faculty supervisor">
              <div class="stack">
                @if (p.facultySupervisor; as f) { <p><strong>{{ f.name }}</strong> is assigned. Choose someone else to replace them.</p> }
                <app-list-state [loading]="supervisors.loading()" [error]="supervisors.error()" [empty]="!supervisors.value()?.length"
                  emptyText="No other faculty supervisor has a free place. Invite one first." (retry)="supervisors.load()" />
                @if (supervisors.value()?.length) {
                  <p class="small">Suggested by expertise first, then by the fewest interns. Supervisors who are full are not listed.</p>
                  <table class="table">
                    <thead><tr><th style="width: 38%">Supervisor</th><th style="width: 38%">Expertise</th><th>Interns</th></tr></thead>
                    <tbody>
                      @for (s of supervisors.value(); track s.id) {
                        <tr>
                          <td><label class="choice"><input type="radio" name="supervisor" [checked]="s.id === supervisor()" (change)="supervisor.set(s.id)" />{{ s.name }}</label></td>
                          <td data-label="Expertise">{{ s.expertise.join(', ') }}</td>
                          <td data-label="Interns"><div>{{ s.interns }} of {{ s.maxInterns }}</div>@if (s.match) { <div class="sub">Fits the preferred field</div> }</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                }
                @if (pending()) {
                  <label class="choice" [formGroup]="form"><input type="checkbox" formControlName="isSummer" />This is a summer internship</label>
                  <div class="row">
                    <button class="btn" type="button" [disabled]="saving()" (click)="approve()">{{ supervisor() ? 'Approve and assign' : 'Approve without a supervisor' }}</button>
                    <button class="btn btn-danger" type="button" [disabled]="saving()" (click)="reject()">Reject placement</button>
                  </div>
                } @else {
                  <div class="row"><button class="btn" type="button" [disabled]="saving() || !supervisor()" (click)="assign()">{{ p.facultySupervisor ? 'Replace supervisor' : 'Assign supervisor' }}</button></div>
                }
              </div>
            </app-panel>
          }
          @if (canCancel()) {
            <div class="row"><button class="btn btn-danger" type="button" [disabled]="saving()" (click)="cancel()">Cancel internship</button></div>
          }
        </div>
        <div class="stack-wide">
          <app-panel heading="Checks">
            <div class="checks">
              <div>4 or more semesters <app-status-badge [status]="'' + p.student.completedSemesters" [tone]="p.checks!.semesters ? 'good' : 'bad'" /></div>
              <div>CGPA of 2.0 or more <app-status-badge [status]="'' + p.student.cgpa" [tone]="p.checks!.cgpa ? 'good' : 'bad'" /></div>
              <div>Company approved <app-status-badge [status]="p.checks!.company === null ? 'With this' : p.checks!.company ? 'Yes' : 'No'" [tone]="p.checks!.company === null ? 'warn' : p.checks!.company ? 'good' : 'bad'" /></div>
              <div>At least 6 weeks <app-status-badge [status]="p.checks!.length ? 'Yes' : 'No'" [tone]="p.checks!.length ? 'good' : 'bad'" /></div>
              @if (!pending()) { <div>Summer internship <app-status-badge [status]="p.isSummer ? 'Yes' : 'No'" /></div> }
            </div>
          </app-panel>
          <app-panel heading="Paper forms">
            <div class="stack" style="gap: 8px">
              <label class="choice"><input type="checkbox" [disabled]="!beforeStart()" [checked]="p.consentReceived" (change)="check('consentReceived', !p.consentReceived)" />Consent form received</label>
              <label class="choice"><input type="checkbox" [disabled]="!beforeStart()" [checked]="p.registrationReceived" (change)="check('registrationReceived', !p.registrationReceived)" />Course registration form received</label>
              <p class="small">The internship cannot start until both are received.</p>
              @if (beforeStart()) { <div><strong>Copies from the student</strong><app-form-copies [internship]="p" /></div> }
            </div>
          </app-panel>
          <app-panel heading="History"><app-review-history [entries]="p.statusHistory" /></app-panel>
        </div>
      </div>
    }
  `
})
export class PlacementReview implements OnInit {
  private readonly placements = inject(PlacementService);
  private readonly confirm = inject(ConfirmService);
  readonly id = input.required<string>();
  protected readonly length = lengthText;
  protected readonly hasWork = hasWork;
  protected readonly placement = signal<Internship | null>(null);
  protected readonly supervisors = new Loader(() => this.placements.supervisors(this.id()));
  protected readonly supervisor = signal('');
  protected readonly loading = signal(false);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly message = signal('');
  protected readonly error = signal('');
  protected readonly pending = computed(() => this.placement()?.status === 'Pending approval');
  protected readonly beforeStart = computed(() => BEFORE_START.includes(this.placement()?.status ?? ''));
  protected readonly canAssign = computed(() => [...BEFORE_START, 'Active', 'Documents due'].includes(this.placement()?.status ?? ''));
  protected readonly canCancel = computed(() => this.canAssign() && !this.pending());
  protected readonly form = inject(NonNullableFormBuilder).group({ registrationType: 'SECP', registrationNo: '', isSummer: false });

  ngOnInit(): void {
    this.load();
    this.supervisors.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.placements.internship(this.id()).subscribe({
      next: (placement) => {
        this.loading.set(false);
        this.placement.set(placement);
        const { registrationType = 'SECP', registrationNo = '' } = placement.host ?? {};
        this.form.patchValue({ registrationType, registrationNo });
      },
      error: (error: ApiError) => { this.loading.set(false); this.loadError.set(error.message); }
    });
  }

  protected approve(linkCompany = false): void {
    const { isSummer, ...number } = this.form.getRawValue();
    const body = { decision: 'Approve', isSummer, linkCompany, facultySupervisor: this.supervisor(), ...(this.placement()!.host && number) };
    this.save(this.placements.reviewPlacement(this.id(), body), (p) =>
      p.emailSent === false ? 'Approved, but the invitation email failed. Resend it from Invitations.' : 'The placement is approved.');
  }

  protected reject(): void {
    this.confirm.ask({
      title: 'Reject this placement?', text: ['The seat becomes free and the student can look for another placement.'],
      confirm: 'Reject placement', danger: true, reason: 'Reason'
    }).subscribe(({ reason }) =>
      this.save(this.placements.reviewPlacement(this.id(), { decision: 'Reject', comment: reason }), () => 'The placement was rejected.'));
  }

  protected cancel(): void {
    this.confirm.ask({
      title: 'Cancel this internship?', text: ['This ends the internship and frees its seat. You cannot undo it.'],
      confirm: 'Cancel internship', danger: true, reason: 'Reason'
    }).subscribe(({ reason }) => this.save(this.placements.setInternshipStatus(this.id(), 'Cancelled', reason), () => 'The internship was cancelled.'));
  }

  protected assign(): void {
    this.save(this.placements.assignSupervisor(this.id(), this.supervisor()), (p) => `${p.facultySupervisor?.name} is now the supervisor.`);
  }

  protected check(field: 'consentReceived' | 'registrationReceived', value: boolean): void {
    this.save(this.placements.saveOfficeChecks(this.id(), { [field]: value }), () => 'The paper forms were updated.');
  }

  private save(request: Observable<Internship>, done: (placement: Internship) => string): void {
    this.saving.set(true);
    this.message.set('');
    this.error.set('');
    request.subscribe({
      next: (placement) => {
        this.saving.set(false);
        this.placement.set(placement);
        this.supervisor.set('');
        this.message.set(done(placement));
        this.supervisors.load();
      },
      error: (error: ApiError) => {
        this.saving.set(false);
        if (error.code === 'CONFIRM_LINK') return this.askLink(error.message);
        this.error.set(error.message);
        showServerErrors(this.form, error);
      }
    });
  }

  private askLink(message: string): void {
    this.confirm.ask({ title: 'Use the existing company account?', text: [`${message}.`], confirm: 'Link and approve' }).subscribe(() => this.approve(true));
  }
}
