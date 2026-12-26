import { signal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import { ApiError } from '../core/api.service';

/** Loads something from the API and keeps its value, loading state and error in signals. */
export class Loader<T> {
  readonly value = signal<T | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  private request?: Subscription;

  constructor(private readonly source: () => Observable<T>) {}

  load(): void {
    this.request?.unsubscribe(); // An older, slower reply must not replace a newer one.
    this.loading.set(true);
    this.error.set('');
    this.request = this.source().subscribe({
      next: (value) => { this.loading.set(false); this.value.set(value); },
      error: (error: ApiError) => { this.loading.set(false); this.error.set(error.message); }
    });
  }
}
