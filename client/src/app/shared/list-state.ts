import { Component, input, output } from '@angular/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';

/** The loading, error and empty messages that every list needs. */
@Component({
  selector: 'app-list-state',
  imports: [MatProgressBarModule],
  template: `
    @if (loading()) {
      <mat-progress-bar mode="indeterminate" aria-label="Loading" />
    } @else if (error()) {
      <div class="pad"><div class="notice bad" role="alert">{{ error() }} <button class="link" type="button" (click)="retry.emit()">Try again</button></div></div>
    } @else if (empty()) {
      <p class="pad muted">{{ emptyText() }}</p>
    }
  `,
  // Takes no space, not even a gap, when there is nothing to say.
  styles: `:host(:empty) { display: none; } .pad { padding: 20px; }`
})
export class ListState {
  readonly loading = input(false);
  readonly error = input('');
  readonly empty = input(false);
  readonly emptyText = input('Nothing here yet.');
  readonly retry = output<void>();
}
