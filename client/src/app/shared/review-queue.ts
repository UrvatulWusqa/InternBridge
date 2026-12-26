import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { ApiError } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Internship } from '../core/models';
import { PlacementService } from '../core/placement.service';
import { Field, InputDirective } from './field';
import { ListState } from './list-state';
import { Loader } from './loader';
import { Panel } from './panel';
import { StatusBadge } from './status-badge';
import { isLog, kindOf, waitingFor } from './work';
import { WorkContent } from './work-content';

/** The logs and documents that wait for this supervisor, one open at a time. */
@Component({
  selector: 'app-review-queue',
  imports: [Field, InputDirective, ListState, Panel, StatusBadge, WorkContent],
  template: `
    @if (message()) { <div class="notice good" role="status" style="margin-bottom: 20px">{{ message() }}</div> }
    @if (current(); as c) {
      <div class="with-side" style="--side: 300px">
        <app-panel [heading]="c.title + ': ' + c.internship.student.name">
          <app-list-state [loading]="details.loading()" [error]="details.error()" (retry)="details.load()" />
          @if (item(); as work) {
            <div class="stack">
              <app-work-content [item]="work" />
              <app-field label="Feedback" hint="The student will see this. It is needed only when you ask for changes.">
                <textarea appInput rows="3" maxlength="1000" #box [value]="comment()" (input)="comment.set(box.value)"></textarea>
              </app-field>
              @if (error()) { <div class="notice bad" role="alert">{{ error() }}</div> }
              <div class="row">
                <button class="btn" type="button" [disabled]="saving()" (click)="decide('Approved')">{{ approveText() }}</button>
                <button class="btn btn-outline" type="button" [disabled]="saving()" (click)="decide('Changes asked')">Ask for changes</button>
              </div>
            </div>
          }
        </app-panel>
        <app-panel heading="Waiting">
          <ul>
            @for (w of waiting(); track w.id) {
              <li><strong>{{ w.title }}</strong><div class="small">{{ w.internship.student.name }}</div>
                @if (w.id === c.id) { <app-status-badge status="Open now" tone="info" /> }
                @else { <button class="link" type="button" [attr.aria-label]="'Open ' + w.title + ' of ' + w.internship.student.name" (click)="chosen.set(w.id)">Open</button> }
              </li>
            }
          </ul>
        </app-panel>
      </div>
    } @else {
      <app-panel><p class="muted">Nothing waits for your review.</p></app-panel>
    }
  `,
  styles: `ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 16px; } li + li { border-top: 1px solid var(--line); padding-top: 16px; }`
})
export class ReviewQueue {
  private readonly placements = inject(PlacementService);
  private readonly user = inject(AuthService).user;
  readonly internships = input.required<Internship[]>();
  /** The item to open first. */
  readonly first = input<string>();
  readonly reviewed = output<void>();

  protected readonly chosen = signal('');
  protected readonly comment = signal('');
  protected readonly saving = signal(false);
  protected readonly message = signal('');
  protected readonly error = signal('');
  protected readonly waiting = computed(() => waitingFor(this.user()!.role, this.internships()));
  protected readonly current = computed(() => {
    const id = this.chosen() || this.first();
    return this.waiting().find((w) => w.id === id) ?? this.waiting()[0];
  });
  /** The list has no texts, so the open item is loaded separately. */
  protected readonly details = new Loader(() => this.placements.internship(this.current()!.internship.id));
  protected readonly item = computed(() => {
    const internship = this.details.value();
    return internship && [...internship.logs, ...internship.documents].find((i) => i.id === this.current()?.id);
  });
  protected readonly approveText = computed(() => {
    const item = this.item()!;
    return isLog(item) ? 'Approve log' : item.type === 'proposal' ? 'Accept proposal' : 'Mark as reviewed';
  });

  constructor() {
    effect(() => {
      if (!this.current()) return;
      untracked(() => { this.comment.set(''); this.error.set(''); this.details.load(); });
    });
  }

  protected decide(decision: 'Approved' | 'Changes asked'): void {
    const { id, title, internship } = this.current()!;
    this.message.set('');
    this.error.set(decision === 'Changes asked' && !this.comment().trim() ? 'Write what the student should change.' : '');
    if (this.error()) return;
    this.saving.set(true);
    this.placements.reviewWork(kindOf(this.item()!), id, decision, this.comment().trim()).subscribe({
      next: () => {
        this.saving.set(false);
        this.message.set(`${title} of ${internship.student.name}: ${decision === 'Approved' ? 'approved' : 'changes asked'}.`);
        this.reviewed.emit();
      },
      error: (error: ApiError) => { this.saving.set(false); this.error.set(error.message); }
    });
  }
}
