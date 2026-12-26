import { Routes } from '@angular/router';
import { guestGuard, roleGuard } from './core/guards';
import { Layout } from './shared/layout';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: '', loadChildren: () => import('./auth/auth.routes').then((m) => m.authRoutes) },
  { path: 'student', component: Layout, canActivate: [roleGuard('student')],
    loadChildren: () => import('./student/student.routes').then((m) => m.studentRoutes) },
  { path: 'recruiter', component: Layout, canActivate: [roleGuard('recruiter')],
    loadChildren: () => import('./recruiter/recruiter.routes').then((m) => m.recruiterRoutes) },
  { path: 'faculty', component: Layout, canActivate: [roleGuard('faculty')],
    loadChildren: () => import('./faculty/faculty.routes').then((m) => m.facultyRoutes) },
  { path: 'officer', component: Layout, canActivate: [roleGuard('officer')],
    loadChildren: () => import('./officer/officer.routes').then((m) => m.officerRoutes) },
  { path: '**', canActivate: [guestGuard], loadComponent: () => import('./auth/not-found').then((m) => m.NotFound) }
];
