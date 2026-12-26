import { Routes } from '@angular/router';
import { guestGuard } from '../core/guards';

export const authRoutes: Routes = [
  { path: 'login', title: 'Sign in | InternBridge', canActivate: [guestGuard], loadComponent: () => import('./login').then((m) => m.Login) },
  { path: 'sign-up/student', title: 'Student sign-up | InternBridge', canActivate: [guestGuard],
    loadComponent: () => import('./student-sign-up').then((m) => m.StudentSignUp) },
  { path: 'sign-up/recruiter', title: 'Recruiter sign-up | InternBridge', canActivate: [guestGuard],
    loadComponent: () => import('./recruiter-sign-up').then((m) => m.RecruiterSignUp) },
  // No guest guard: an email link must open even when another account is signed in.
  { path: 'verify-email', title: 'Confirm email | InternBridge', loadComponent: () => import('./verify-email').then((m) => m.VerifyEmail) },
  { path: 'accept-invite', title: 'Accept invitation | InternBridge', loadComponent: () => import('./accept-invite').then((m) => m.AcceptInvite) }
];
