import { Routes } from '@angular/router';

export const studentRoutes: Routes = [
  { path: '', title: 'Dashboard | InternBridge', loadComponent: () => import('./dashboard').then((m) => m.StudentDashboard) },
  { path: 'vacancies', title: 'Vacancies | InternBridge', loadComponent: () => import('./vacancy-list').then((m) => m.VacancyList) },
  { path: 'vacancies/self-arranged', title: 'Self-arranged internship | InternBridge',
    loadComponent: () => import('./self-arranged').then((m) => m.SelfArranged) },
  { path: 'vacancies/:id', title: 'Vacancy | InternBridge', loadComponent: () => import('./vacancy-details').then((m) => m.VacancyDetails) },
  { path: 'applications', title: 'Applications | InternBridge', loadComponent: () => import('./applications').then((m) => m.Applications) },
  { path: 'internship', title: 'My internship | InternBridge', loadComponent: () => import('./my-internship').then((m) => m.MyInternship) },
  { path: 'logs', title: 'Weekly logs | InternBridge', loadComponent: () => import('./weekly-logs').then((m) => m.WeeklyLogs) },
  { path: 'documents', title: 'Documents | InternBridge', loadComponent: () => import('./documents').then((m) => m.Documents) },
  { path: 'documents/progress/:number', title: 'Progress report | InternBridge', loadComponent: () => import('./progress-form').then((m) => m.ProgressForm) },
  { path: 'documents/:type', title: 'Document | InternBridge', loadComponent: () => import('./document-upload').then((m) => m.DocumentUpload) },
  { path: 'result', title: 'Result | InternBridge', loadComponent: () => import('./result').then((m) => m.Result) },
  { path: 'notifications', title: 'Notifications | InternBridge', loadComponent: () => import('../shared/notifications').then((m) => m.NotificationsPage) },
  { path: 'profile', title: 'Profile | InternBridge', loadComponent: () => import('./profile').then((m) => m.StudentProfile) }
];
