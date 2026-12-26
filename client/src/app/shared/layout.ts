import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../core/auth.service';
import { Role } from '../core/models';

interface MenuItem { label: string; icon: string; path: string }

const menus: Record<Role, MenuItem[]> = {
  student: [{ label: 'Dashboard', icon: 'home', path: '/student' }],
  recruiter: [
    { label: 'Dashboard', icon: 'home', path: '/recruiter' },
    { label: 'Company profile', icon: 'business', path: '/recruiter/company' }
  ],
  faculty: [{ label: 'Dashboard', icon: 'home', path: '/faculty' }],
  officer: [
    { label: 'Dashboard', icon: 'home', path: '/officer' },
    { label: 'Student list', icon: 'groups', path: '/officer/students' },
    { label: 'Companies', icon: 'business', path: '/officer/companies' },
    { label: 'Faculty invitations', icon: 'mail', path: '/officer/invitations' }
  ]
};

const roleNames: Record<Role, string> = {
  student: 'Student', recruiter: 'Recruiter', faculty: 'Faculty supervisor', officer: 'Placement officer'
};

@Component({
  selector: 'app-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatButtonModule, MatIconModule],
  template: `
    <header>
      <button class="menu-button" type="button" (click)="open.set(!open())" [attr.aria-expanded]="open()" aria-label="Menu">
        <mat-icon>{{ open() ? 'close' : 'menu' }}</mat-icon>
      </button>
      <span class="brand">InternBridge</span>
    </header>
    <nav [class.open]="open()" aria-label="Main">
      <span class="brand">InternBridge</span>
      @for (item of menu(); track item.path) {
        <a [routerLink]="item.path" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: isHome(item.path) }"
          ariaCurrentWhenActive="page" (click)="open.set(false)">
          <mat-icon>{{ item.icon }}</mat-icon>{{ item.label }}
        </a>
      }
      @if (auth.user(); as user) {
        <div class="account">
          <strong>{{ user.name }}</strong>
          <span>{{ roleNames[user.role] }}</span>
          <button type="button" (click)="auth.logout()"><mat-icon>logout</mat-icon>Sign out</button>
        </div>
      }
    </nav>
    <main><router-outlet /></main>
  `,
  styles: `
    :host { display: grid; grid-template-columns: 240px minmax(0, 1fr); min-height: 100dvh; }
    header { display: none; }
    nav { background: var(--ink); color: #c3cfe2; display: flex; flex-direction: column; gap: 2px; padding: 24px 12px;
      position: sticky; top: 0; height: 100dvh; overflow-y: auto; }
    .brand { color: #fff; font-size: 20px; font-weight: 500; }
    nav .brand { padding: 0 12px 20px; }
    a, .account button { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 8px; color: inherit;
      text-decoration: none; }
    a:hover, .account button:hover { background: #20334f; color: #fff; }
    a.active { background: #2b4367; color: #fff; }
    a:focus-visible, button:focus-visible { outline: 2px solid #9cc4ff; outline-offset: -2px; }
    .account { margin-top: auto; padding-top: 24px; display: grid; }
    .account strong { color: #fff; font-weight: 500; padding: 0 12px; overflow-wrap: anywhere; }
    .account span { padding: 0 12px 8px; font-size: 13px; }
    .account button, .menu-button { background: none; border: 0; font: inherit; cursor: pointer; }
    main { padding: 32px clamp(16px, 4vw, 48px); max-width: 1200px; width: 100%; }
    @media (max-width: 860px) {
      :host { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto 1fr; }
      header { display: flex; align-items: center; gap: 8px; background: var(--ink); padding: 8px 12px; position: sticky; top: 0; z-index: 3; }
      .menu-button { color: #fff; padding: 8px; display: grid; }
      nav { display: none; position: fixed; inset: 56px 0 0 0; height: auto; z-index: 2; padding-top: 12px; }
      nav.open { display: flex; }
      nav .brand { display: none; }
      main { padding-top: 24px; }
    }
  `
})
export class Layout {
  protected readonly auth = inject(AuthService);
  protected readonly roleNames = roleNames;
  protected readonly open = signal(false);
  protected readonly menu = computed(() => (this.auth.user() ? menus[this.auth.user()!.role] : []));

  /** "/officer" also starts every other officer address, so the dashboard link needs an exact match. */
  protected isHome(path: string): boolean {
    return path.split('/').length === 2;
  }
}
