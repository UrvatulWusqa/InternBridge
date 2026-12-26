import { Routes } from '@angular/router';

export const recruiterRoutes: Routes = [
  { path: '', title: 'Dashboard | InternBridge', loadComponent: () => import('./dashboard').then((m) => m.RecruiterDashboard) },
  { path: 'company', title: 'Company profile | InternBridge', loadComponent: () => import('./company-profile').then((m) => m.CompanyProfile) }
];
