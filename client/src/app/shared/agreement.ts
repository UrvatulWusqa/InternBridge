import { Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Internship } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { FormCopies } from './form-copies';
import { Panel } from './panel';
import { StatusBadge } from './status-badge';

/** The internship agreement, with who accepted it. The student, faculty supervisor and officer use it. */
@Component({
  selector: 'app-agreement',
  imports: [RouterLink, FormCopies, Panel, StatusBadge],
  template: `
    <div [class.with-side]="!stacked()" [class.stack-wide]="stacked()" style="--side: 320px">
      <app-panel heading="Internship agreement">
        <div class="stack">
          <p>{{ isStudent() ? 'I accept this internship and agree to:' : internship().student.name + ' accepts this internship and agrees to:' }}</p>
          <ol>
            <li>Follow the host organization's rules and code of conduct.</li>
            <li>Be punctual, disciplined and professional.</li>
            <li>Complete {{ isStudent() ? 'my' : 'the' }} assigned work to the best of {{ isStudent() ? 'my' : 'their' }} ability.</li>
            <li>Update {{ isStudent() ? 'my' : 'the' }} faculty supervisor regularly.</li>
            <li>Keep sensitive information confidential.</li>
            <li>Submit all reports and documents on time.</li>
          </ol>
          @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
          @if (mine()) {
            <div class="notice good" role="status">You accepted this agreement.</div>
          } @else {
            <div>
              <label class="choice"><input type="checkbox" [checked]="read()" (change)="read.set(!read())" />I have read and accept this agreement</label>
              @if (declares()) {
                <label class="choice"><input type="checkbox" [checked]="notEnrolled()" (change)="notEnrolled.set(!notEnrolled())" />I am not enrolled in other courses this summer</label>
              }
              @if (tried() && !complete()) { <div class="field-error" role="alert">{{ declares() ? 'Tick both boxes first.' : 'Tick the box first.' }}</div> }
            </div>
            <p class="small">{{ isOfficer() ? 'The date and the time' : 'Your name, the date and the time' }} will be recorded as your signature.</p>
            <div class="row"><button class="btn" type="button" [disabled]="saving()" (click)="accept()">{{ saving() ? 'Accepting…' : 'Accept agreement' }}</button></div>
          }
        </div>
      </app-panel>
      <app-panel [heading]="isStudent() ? 'Needed before you start' : 'Needed before the start'">
        <div class="checks">
          @for (item of needed(); track item.text) {
            <div>{{ item.text }} <app-status-badge [status]="item.done ? item.word : 'To do'" /></div>
          }
        </div>
        @if (isStudent()) { <p class="extra"><a routerLink="/student/documents"><strong>Download or upload the forms</strong></a></p> }
        @else if (!isOfficer()) { <div class="extra"><app-form-copies [internship]="internship()" /></div> }
      </app-panel>
    </div>
  `,
  styles: `ol { padding-left: 24px; display: grid; gap: 8px; margin: 0; } .extra { margin-top: 16px; }`
})
export class Agreement {
  private readonly placements = inject(PlacementService);
  private readonly user = inject(AuthService).user;
  readonly internship = input.required<Internship>();
  /** Puts the second panel below the first one. */
  readonly stacked = input(false);
  readonly accepted = output<Internship>();

  protected readonly read = signal(false);
  protected readonly notEnrolled = signal(false);
  protected readonly tried = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly isStudent = computed(() => this.user()?.role === 'student');
  protected readonly isOfficer = computed(() => this.user()?.role === 'officer');
  protected readonly declares = computed(() => this.isStudent() && this.internship().isSummer);
  protected readonly complete = computed(() => this.read() && (!this.declares() || this.notEnrolled()));
  protected readonly mine = computed(() => this.internship().agreement[this.user()!.role as 'student' | 'faculty' | 'officer']);
  protected readonly needed = computed(() => {
    const { agreement, consentReceived, registrationReceived } = this.internship();
    return [
      { text: this.isStudent() ? 'Your acceptance' : 'Student', done: agreement.student, word: 'Accepted' },
      { text: 'Faculty supervisor', done: agreement.faculty, word: 'Accepted' },
      { text: 'Internship Office', done: agreement.officer, word: 'Accepted' },
      { text: 'Paper consent form', done: consentReceived, word: 'Received' },
      { text: 'Paper registration form', done: registrationReceived, word: 'Received' }
    ];
  });

  protected accept(): void {
    this.tried.set(true);
    if (!this.complete() || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.placements.acceptAgreement(this.internship().id, this.notEnrolled()).subscribe({
      next: (internship) => { this.saving.set(false); this.accepted.emit(internship); },
      error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); }
    });
  }
}
