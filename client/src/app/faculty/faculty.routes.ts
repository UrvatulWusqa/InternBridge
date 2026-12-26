import { Routes } from '@angular/router';

export const facultyRoutes: Routes = [
  { path: '', title: 'Dashboard | InternBridge', loadComponent: () => import('./dashboard').then((m) => m.FacultyDashboard) }
];
