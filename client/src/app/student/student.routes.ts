import { Routes } from '@angular/router';

export const studentRoutes: Routes = [
  { path: '', title: 'Dashboard | InternBridge', loadComponent: () => import('./dashboard').then((m) => m.StudentDashboard) }
];
