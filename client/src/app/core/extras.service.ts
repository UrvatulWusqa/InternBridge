import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { ApiService } from './api.service';
import { Interview, Notifications, Statistics } from './models';

/** Interviews, notifications and statistics. */
@Injectable({ providedIn: 'root' })
export class ExtrasService {
  private readonly api = inject(ApiService);
  /** Shown in the side menu. */
  readonly unread = signal(0);
  /** The newest list, which the open page shows without a reload. */
  readonly latest = signal<Notifications | null>(null);
  private readonly count = tap<Notifications>((list) => { this.unread.set(list.unread); this.latest.set(list); });

  interviews(): Observable<Interview[]> { return this.api.get('/interviews'); }
  /** Moves an interview when it already exists. */
  saveInterview(id: string | undefined, body: unknown): Observable<Interview> {
    return id ? this.api.patch(`/interviews/${id}`, body) : this.api.post('/interviews', body);
  }
  cancelInterview(id: string): Observable<Interview> { return this.api.patch(`/interviews/${id}`, { status: 'Cancelled' }); }

  notifications(): Observable<Notifications> { return this.api.get<Notifications>('/notifications').pipe(this.count); }
  markRead(id: string): Observable<Notifications> { return this.api.patch<Notifications>(`/notifications/${id}/read`, {}).pipe(this.count); }
  markAllRead(): Observable<Notifications> { return this.api.patch<Notifications>('/notifications/read', {}).pipe(this.count); }

  /** The next person who signs in on this computer must not see them. */
  forgetNotifications(): void { this.unread.set(0); this.latest.set(null); }

  statistics(term: string): Observable<Statistics> { return this.api.get('/stats/overview', term ? { term } : {}); }
}
