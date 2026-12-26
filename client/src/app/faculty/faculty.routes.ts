import { Routes } from '@angular/router';

export const facultyRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'interns' },
  { path: 'interns', title: 'Dashboard | InternBridge', loadComponent: () => import('./dashboard').then((m) => m.FacultyDashboard) },
  { path: 'interns/:id', title: 'Intern | InternBridge', loadComponent: () => import('../shared/intern-details').then((m) => m.InternDetails) },
  { path: 'notifications', title: 'Notifications | InternBridge', loadComponent: () => import('../shared/notifications').then((m) => m.NotificationsPage) },
  { path: 'reviews', title: 'Reviews | InternBridge', loadComponent: () => import('./reviews').then((m) => m.Reviews) },
  { path: 'marks', title: 'Marks | InternBridge', loadComponent: () => import('../shared/marks-list').then((m) => m.MarksList) },
  { path: 'marks/:id', title: 'Marks | InternBridge', loadComponent: () => import('../shared/marks-form').then((m) => m.MarksForm) }
];
