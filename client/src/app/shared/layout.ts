import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { EMPTY, catchError, exhaustMap, filter, fromEvent, interval, merge, startWith } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { ExtrasService } from '../core/extras.service';
import { Role } from '../core/models';

interface Area { name: string; menu: { label: string; path: string }[] }

/** The side menu of each role. Later phases add their screens here, so that no link leads nowhere. */
const areas: Record<Role, Area> = {
  student: {
    name: 'Student',
    menu: [
      { label: 'Dashboard', path: '/student' },
      { label: 'Vacancies', path: '/student/vacancies' },
      { label: 'Applications', path: '/student/applications' },
      { label: 'My internship', path: '/student/internship' },
      { label: 'Weekly logs', path: '/student/logs' },
      { label: 'Documents', path: '/student/documents' },
      { label: 'Result', path: '/student/result' },
      { label: 'Profile', path: '/student/profile' }
    ]
  },
  recruiter: {
    name: 'Company',
    menu: [
      { label: 'Dashboard', path: '/recruiter' },
      { label: 'Vacancies', path: '/recruiter/vacancies' },
      { label: 'Applicants', path: '/recruiter/applicants' },
      { label: 'Interviews', path: '/recruiter/interviews' },
      { label: 'Interns', path: '/recruiter/interns' },
      { label: 'Company profile', path: '/recruiter/company' }
    ]
  },
  faculty: {
    name: 'Faculty supervisor',
    menu: [
      { label: 'My interns', path: '/faculty/interns' },
      { label: 'Reviews', path: '/faculty/reviews' },
      { label: 'Marks', path: '/faculty/marks' }
    ]
  },
  officer: {
    name: 'Internship Office',
    menu: [
      { label: 'Dashboard', path: '/officer' },
      { label: 'Student list', path: '/officer/students' },
      { label: 'Companies', path: '/officer/companies' },
      { label: 'Placements', path: '/officer/placements' },
      { label: 'Document checks', path: '/officer/documents' },
      { label: 'Marks', path: '/officer/marks' },
      { label: 'Templates', path: '/officer/templates' },
      { label: 'Invitations', path: '/officer/invitations' },
      { label: 'Statistics', path: '/officer/statistics' }
    ]
  }
};

@Component({
  selector: 'app-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <aside [class.open]="menuOpen()" (document:keydown.escape)="menuOpen() && closeMenu(toggle)">
      <div class="top">
        <div><div class="brand">InternBridge</div><div class="area">{{ area()?.name }}</div></div>
        <button #toggle class="toggle" type="button" aria-controls="menu" [attr.aria-expanded]="menuOpen()" (click)="menuOpen.set(!menuOpen())">
          {{ menuOpen() ? 'Close' : 'Menu' }}
          @if (extras.unread() && !menuOpen()) { <span class="unread">{{ extras.unread() }}<span class="hidden"> unread</span></span> }
        </button>
      </div>
      <nav id="menu" aria-label="Main" (click)="menuOpen.set(false)">
        @for (item of area()?.menu; track item.path) {
          <a [routerLink]="item.path" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: isHome(item.path) }"
            ariaCurrentWhenActive="page">{{ item.label }}</a>
        }
        @if (area()) {
          <a [routerLink]="auth.homeUrl() + '/notifications'" routerLinkActive="active" ariaCurrentWhenActive="page">Notifications
            @if (extras.unread()) { <span class="unread">{{ extras.unread() }}<span class="hidden"> unread</span></span> }</a>
        }
      </nav>
      <div class="account"><div class="name" [title]="accountName()">{{ accountName() }}</div><button type="button" (click)="auth.logout()">Sign out</button></div>
    </aside>
    <main><router-outlet /></main>
  `,
  styles: `
    :host { display: grid; grid-template-columns: 233px minmax(0, 1fr); min-height: 100vh; }
    aside { position: sticky; top: 0; height: 100vh; overflow-y: auto; padding: 28px 16px; background: var(--panel-dark); color: #fff;
      display: flex; flex-direction: column; gap: 28px; }
    .top { padding: 0 14px; }
    .brand { font-size: 22px; font-weight: 700; }
    .area { color: var(--dark-muted); font-size: 15px; }
    nav { display: flex; flex-direction: column; gap: 4px; }
    nav a { min-height: 44px; padding: 0 14px; display: flex; align-items: center; border-radius: 8px; color: #fff; text-decoration: none; font-weight: 500; }
    nav a:hover { background: #1b5664; }
    nav a.active { background: var(--menu-active); font-weight: 700; }
    .unread { margin-left: auto; min-width: 26px; padding: 1px 8px; border-radius: 13px; background: var(--accent); color: var(--text); font-size: 14px; font-weight: 700; text-align: center; }
    .hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    .account { margin-top: auto; padding: 16px 14px 0; border-top: 1px solid var(--dark-line); }
    .name { font-weight: 600; overflow: hidden; text-overflow: ellipsis; }
    .toggle { display: none; }
    .account button { min-height: 44px; padding: 0; border: 0; background: none; color: #fff; font: inherit; text-decoration: underline; cursor: pointer; }
    aside :focus-visible { outline-color: #fff; }
    main { min-width: 0; padding: 36px 40px 48px; }
    /* Every page is a column of sections with the same gap. */
    main ::ng-deep > router-outlet + * { display: flex; flex-direction: column; gap: 24px; max-width: 1440px; margin: 0 auto; }

    /* Tablets and phones: the side menu becomes a bar at the top. The Menu button opens it over the whole screen. */
    @media (max-width: 1023px) {
      :host { display: block; padding-top: 68px; }
      aside { position: fixed; z-index: 10; inset: 0 0 auto; height: auto; padding: 0 24px; gap: 16px; }
      .top { min-height: 68px; flex: none; padding: 0; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
      .brand { font-size: 20px; line-height: 1.3; }
      .toggle { min-height: 44px; padding: 0 16px; display: inline-flex; align-items: center; gap: 8px; border: 1px solid var(--dark-line); border-radius: 8px;
        background: none; color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
      nav, .account { display: none; }
      aside.open { bottom: 0; overscroll-behavior: contain; }
      .open nav { display: flex; }
      .open nav a { min-height: 48px; flex: none; }
      .open .account { display: block; padding-bottom: 20px; }
      .open + main { visibility: hidden; }
      main { padding: 28px 24px 40px; }
    }
    @media (max-width: 767px) {
      aside { padding: 0 16px; }
      main { padding: 24px 16px 40px; }
      main ::ng-deep > router-outlet + * { gap: 20px; }
    }
  `
})
export class Layout {
  protected readonly auth = inject(AuthService);
  protected readonly area = computed(() => (this.auth.user() ? areas[this.auth.user()!.role] : null));
  protected readonly accountName = computed(() => {
    const user = this.auth.user();
    if (user?.role === 'officer') return user.email;
    return user?.company?.name ?? user?.name;
  });

  protected readonly extras = inject(ExtrasService);
  /** Only small screens have the Menu button. */
  protected readonly menuOpen = signal(false);

  constructor() {
    // The number is renewed and the menu closes each time another page opens.
    inject(Router).events.pipe(filter((event) => event instanceof NavigationEnd), startWith(null), takeUntilDestroyed()).subscribe(() => {
      this.menuOpen.set(false);
      if (this.area()) this.extras.notifications().subscribe({ error: () => {} });
    });
    // New notifications also arrive while a page stays open: every 15 seconds, and at once when the person returns to the tab.
    merge(interval(15_000), fromEvent(document, 'visibilitychange')).pipe(
      filter(() => !document.hidden && !!this.area()),
      exhaustMap(() => this.extras.notifications().pipe(catchError(() => EMPTY))), takeUntilDestroyed()).subscribe();
    inject(DestroyRef).onDestroy(() => this.extras.forgetNotifications());
  }

  protected closeMenu(button: HTMLElement): void {
    this.menuOpen.set(false);
    button.focus();
  }

  /** "/officer" also starts every other officer address, so the dashboard link needs an exact match. */
  protected isHome(path: string): boolean {
    return path.split('/').length === 2;
  }
}
