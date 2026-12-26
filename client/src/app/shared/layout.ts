import { Component, computed, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, startWith } from 'rxjs';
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
      { label: 'Invitations', path: '/officer/invitations' },
      { label: 'Statistics', path: '/officer/statistics' }
    ]
  }
};

@Component({
  selector: 'app-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <aside>
      <div class="top"><div class="brand">InternBridge</div><div class="area">{{ area()?.name }}</div></div>
      <nav aria-label="Main">
        @for (item of area()?.menu; track item.path) {
          <a [routerLink]="item.path" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: isHome(item.path) }"
            ariaCurrentWhenActive="page">{{ item.label }}</a>
        }
        @if (hasNotifications()) {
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
    .account button { min-height: 44px; padding: 0; border: 0; background: none; color: #fff; font: inherit; text-decoration: underline; cursor: pointer; }
    aside :focus-visible { outline-color: #fff; }
    main { min-width: 0; padding: 36px 40px 48px; }
    /* Every page is a column of sections with the same gap. */
    main ::ng-deep > router-outlet + * { display: flex; flex-direction: column; gap: 24px; }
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
  /** The dashboard of the officer already lists everything that waits. */
  protected readonly hasNotifications = computed(() => !!this.auth.user() && this.auth.user()!.role !== 'officer');

  constructor() {
    // The number is renewed each time another page opens.
    inject(Router).events.pipe(filter((event) => event instanceof NavigationEnd), startWith(null), takeUntilDestroyed()).subscribe(() => {
      if (this.hasNotifications()) this.extras.notifications().subscribe({ error: () => {} });
    });
  }

  /** "/officer" also starts every other officer address, so the dashboard link needs an exact match. */
  protected isHome(path: string): boolean {
    return path.split('/').length === 2;
  }
}
