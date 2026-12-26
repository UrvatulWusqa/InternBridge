import { Routes } from '@angular/router';

export const studentRoutes: Routes = [
  { path: '', title: 'Dashboard | InternBridge', loadComponent: () => import('./dashboard').then((m) => m.StudentDashboard) },
  { path: 'vacancies', title: 'Vacancies | InternBridge', loadComponent: () => import('./vacancy-list').then((m) => m.VacancyList) },
  { path: 'vacancies/self-arranged', title: 'Self-arranged internship | InternBridge',
    loadComponent: () => import('./self-arranged').then((m) => m.SelfArranged) },
  { path: 'vacancies/:id', title: 'Vacancy | InternBridge', loadComponent: () => import('./vacancy-details').then((m) => m.VacancyDetails) },
  { path: 'applications', title: 'Applications | InternBridge', loadComponent: () => import('./applications').then((m) => m.Applications) },
  { path: 'internship', title: 'My internship | InternBridge', loadComponent: () => import('./my-internship').then((m) => m.MyInternship) },
  { path: 'profile', title: 'Profile | InternBridge', loadComponent: () => import('./profile').then((m) => m.StudentProfile) }
];
