import { Routes } from '@angular/router';

export const officerRoutes: Routes = [
  { path: '', title: 'Dashboard | InternBridge', loadComponent: () => import('./dashboard').then((m) => m.OfficerDashboard) },
  { path: 'students', title: 'Student list | InternBridge', loadComponent: () => import('./student-list').then((m) => m.StudentList) },
  { path: 'companies', title: 'Companies | InternBridge', loadComponent: () => import('./company-list').then((m) => m.CompanyList) },
  { path: 'companies/:id', title: 'Company review | InternBridge', loadComponent: () => import('./company-review').then((m) => m.CompanyReview) },
  { path: 'placements', title: 'Placements | InternBridge', loadComponent: () => import('./placement-list').then((m) => m.PlacementList) },
  { path: 'placements/:id', title: 'Placement | InternBridge', loadComponent: () => import('./placement-review').then((m) => m.PlacementReview) },
  { path: 'documents', title: 'Document checks | InternBridge', loadComponent: () => import('./document-checks').then((m) => m.DocumentChecks) },
  { path: 'marks', title: 'Marks | InternBridge', loadComponent: () => import('../shared/marks-list').then((m) => m.MarksList) },
  { path: 'marks/:id', title: 'Marks | InternBridge', loadComponent: () => import('../shared/marks-form').then((m) => m.MarksForm) },
  { path: 'statistics', title: 'Statistics | InternBridge', loadComponent: () => import('./statistics').then((m) => m.StatisticsPage) },
  { path: 'notifications', title: 'Notifications | InternBridge', loadComponent: () => import('../shared/notifications').then((m) => m.NotificationsPage) },
  { path: 'templates', title: 'Templates | InternBridge', loadComponent: () => import('./templates').then((m) => m.TemplatesPage) },
  { path: 'invitations', title: 'Invitations | InternBridge', loadComponent: () => import('./invitations').then((m) => m.Invitations) }
];
