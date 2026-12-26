import { Routes } from '@angular/router';

export const facultyRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'interns' },
  { path: 'interns', title: 'Dashboard | InternBridge', loadComponent: () => import('./dashboard').then((m) => m.FacultyDashboard) },
  { path: 'interns/:id', title: 'Intern | InternBridge', loadComponent: () => import('./intern-details').then((m) => m.InternDetails) }
];
