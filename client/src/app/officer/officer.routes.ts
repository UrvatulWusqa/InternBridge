import { Routes } from '@angular/router';

export const officerRoutes: Routes = [
  { path: '', title: 'Dashboard | InternBridge', loadComponent: () => import('./dashboard').then((m) => m.OfficerDashboard) },
  { path: 'students', title: 'Student list | InternBridge', loadComponent: () => import('./student-list').then((m) => m.StudentList) },
  { path: 'companies', title: 'Companies | InternBridge', loadComponent: () => import('./company-list').then((m) => m.CompanyList) },
  { path: 'companies/:id', title: 'Company review | InternBridge', loadComponent: () => import('./company-review').then((m) => m.CompanyReview) },
  { path: 'invitations', title: 'Invitations | InternBridge', loadComponent: () => import('./invitations').then((m) => m.Invitations) }
];
