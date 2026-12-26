import { Routes } from '@angular/router';

export const recruiterRoutes: Routes = [
  { path: '', title: 'Dashboard | InternBridge', loadComponent: () => import('./dashboard').then((m) => m.RecruiterDashboard) },
  { path: 'vacancies', title: 'Vacancies | InternBridge', loadComponent: () => import('./vacancy-list').then((m) => m.VacancyList) },
  { path: 'vacancies/new', title: 'Post a vacancy | InternBridge', loadComponent: () => import('./vacancy-form').then((m) => m.VacancyForm) },
  { path: 'vacancies/:id', title: 'Vacancy | InternBridge', loadComponent: () => import('./vacancy-form').then((m) => m.VacancyForm) },
  { path: 'applicants', title: 'Applicants | InternBridge', loadComponent: () => import('./applicants').then((m) => m.Applicants) },
  { path: 'applicants/:id/offer', title: 'Make an offer | InternBridge', loadComponent: () => import('./make-offer').then((m) => m.MakeOffer) },
  { path: 'notifications', title: 'Notifications | InternBridge', loadComponent: () => import('../shared/notifications').then((m) => m.NotificationsPage) },
  { path: 'interviews', title: 'Interviews | InternBridge', loadComponent: () => import('./interviews').then((m) => m.Interviews) },
  { path: 'interns', title: 'Interns | InternBridge', loadComponent: () => import('./interns').then((m) => m.Interns) },
  { path: 'interns/:id', title: 'Intern | InternBridge', loadComponent: () => import('../shared/intern-details').then((m) => m.InternDetails) },
  { path: 'interns/:id/evaluate', title: 'Evaluation | InternBridge', loadComponent: () => import('./evaluation-form').then((m) => m.EvaluationForm) },
  { path: 'company', title: 'Company profile | InternBridge', loadComponent: () => import('./company-profile').then((m) => m.CompanyProfile) }
];
