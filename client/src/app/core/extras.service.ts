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
  private readonly count = tap<Notifications>(({ unread }) => this.unread.set(unread));

  interviews(): Observable<Interview[]> { return this.api.get('/interviews'); }
  /** Moves an interview when it already exists. */
  saveInterview(id: string | undefined, body: unknown): Observable<Interview> {
    return id ? this.api.patch(`/interviews/${id}`, body) : this.api.post('/interviews', body);
  }
  cancelInterview(id: string): Observable<Interview> { return this.api.patch(`/interviews/${id}`, { status: 'Cancelled' }); }

  notifications(): Observable<Notifications> { return this.api.get<Notifications>('/notifications').pipe(this.count); }
  markRead(id: string): Observable<Notifications> { return this.api.patch<Notifications>(`/notifications/${id}/read`, {}).pipe(this.count); }
  markAllRead(): Observable<Notifications> { return this.api.patch<Notifications>('/notifications/read', {}).pipe(this.count); }

  statistics(term: string): Observable<Statistics> { return this.api.get('/stats/overview', term ? { term } : {}); }
}
