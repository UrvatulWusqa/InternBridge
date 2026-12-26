import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { ApiError, ApiService } from './api.service';
import { CurrentUser, LinkState, SentEmail } from './models';

const TOKEN_KEY = 'internbridge.token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly currentUser = signal<CurrentUser | null>(null);

  readonly user = this.currentUser.asReadonly();
  readonly homeUrl = computed(() => (this.currentUser() ? `/${this.currentUser()!.role}` : '/login'));

  /** Session storage keeps each browser tab separate and forgets the login when the tab closes. */
  get token(): string | null {
    return sessionStorage.getItem(TOKEN_KEY);
  }

  /** Runs once before the first page, so a refresh keeps the person signed in. */
  restore(): Observable<unknown> {
    return this.token ? this.refresh().pipe(catchError(() => of(null))) : of(null);
  }

  refresh(): Observable<CurrentUser> {
    return this.api.get<CurrentUser>('/auth/me').pipe(tap((user) => this.currentUser.set(user)));
  }

  login(credentials: { email: string; password: string }): Observable<CurrentUser> {
    return this.signIn('/auth/login', credentials);
  }

  /** The link from the email and the password of the sign-up. Signs the person in. */
  verifyEmail(token: string, password: string): Observable<CurrentUser> {
    return this.signIn('/auth/verify-email', { token, password });
  }

  /** Looks at an email link without using it. */
  checkLink(token: string, purpose: 'verify-email' | 'reset-password' | 'invitation'): Observable<LinkState> {
    return this.api.post<LinkState>('/auth/check-link', { token, purpose }).pipe(
      // A cut-off address is refused as invalid input. Without a connection the form is shown, and sending it tells more.
      catchError((error: ApiError) => of<LinkState>({ status: error.status === 400 ? 'unknown' : 'open' })));
  }

  /** Sends a new link to the account that an old link belongs to. */
  renewLink(token: string): Observable<SentEmail> {
    return this.api.post('/auth/renew-link', { token });
  }

  private signIn(path: string, body: unknown): Observable<CurrentUser> {
    return this.api.post<{ token: string; user: CurrentUser }>(path, body).pipe(
      tap(({ token, user }) => {
        sessionStorage.setItem(TOKEN_KEY, token);
        this.currentUser.set(user);
      }),
      map(({ user }) => user)
    );
  }

  logout(): void {
    sessionStorage.removeItem(TOKEN_KEY);
    this.currentUser.set(null);
    this.router.navigateByUrl('/login');
  }

  registerStudent(body: unknown): Observable<SentEmail> {
    return this.api.post('/auth/register/student', body);
  }

  registerRecruiter(body: FormData): Observable<SentEmail> {
    return this.api.post('/auth/register/recruiter', body);
  }

  resendVerification(email: string): Observable<{ message: string }> {
    return this.api.post('/auth/resend-verification', { email });
  }

  forgotPassword(email: string): Observable<{ message: string }> {
    return this.api.post('/auth/forgot-password', { email });
  }

  resetPassword(token: string, password: string): Observable<{ changed: true }> {
    return this.api.post('/auth/reset-password', { token, password });
  }

  acceptInvite(body: unknown): Observable<{ email: string }> {
    return this.api.post('/auth/accept-invite', body);
  }
}
