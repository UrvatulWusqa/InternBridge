import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';

/** The loading, error and empty messages that every list needs. */
@Component({
  selector: 'app-list-state',
  imports: [MatButtonModule, MatProgressBarModule],
  template: `
    @if (loading()) {
      <mat-progress-bar mode="indeterminate" aria-label="Loading" />
    } @else if (error()) {
      <div class="notice bad" role="alert">{{ error() }} <button mat-button type="button" (click)="retry.emit()">Try again</button></div>
    } @else if (empty()) {
      <p class="muted">{{ emptyText() }}</p>
    }
  `
})
export class ListState {
  readonly loading = input(false);
  readonly error = input('');
  readonly empty = input(false);
  readonly emptyText = input('Nothing here yet.');
  readonly retry = output<void>();
}
