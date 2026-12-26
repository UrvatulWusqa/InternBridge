import { Routes } from '@angular/router';

export const officerRoutes: Routes = [
  { path: '', title: 'Dashboard | InternBridge', loadComponent: () => import('./dashboard').then((m) => m.OfficerDashboard) },
  { path: 'students', title: 'Student list | InternBridge', loadComponent: () => import('./student-list').then((m) => m.StudentList) },
  { path: 'companies', title: 'Companies | InternBridge', loadComponent: () => import('./company-list').then((m) => m.CompanyList) },
  { path: 'companies/:id', title: 'Company review | InternBridge', loadComponent: () => import('./company-review').then((m) => m.CompanyReview) },
  { path: 'placements', title: 'Placements | InternBridge', loadComponent: () => import('./placement-list').then((m) => m.PlacementList) },
  { path: 'placements/:id', title: 'Placement | InternBridge', loadComponent: () => import('./placement-review').then((m) => m.PlacementReview) },
  { path: 'invitations', title: 'Invitations | InternBridge', loadComponent: () => import('./invitations').then((m) => m.Invitations) }
];
