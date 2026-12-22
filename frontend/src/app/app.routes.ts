import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/guards';
import { Shell } from './layout/shell';
import { BILLING_ROLES, CLINICAL_READ, CLINICAL_WRITE, FINANCE_ROLES } from './core/models';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/login/login').then((m) => m.Login),
  },
  {
    // User guide: open to everyone, signed in or not.
    path: 'help',
    loadComponent: () => import('./features/help/help').then((m) => m.Help),
  },
  {
    // Printable receipt, outside the app layout.
    path: 'receipt/:id',
    canActivate: [authGuard, roleGuard],
    data: { roles: BILLING_ROLES },
    loadComponent: () => import('./features/billing/receipt').then((m) => m.Receipt),
  },
  {
    path: '',
    component: Shell,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'calendar',
        canActivate: [roleGuard],
        data: { roles: CLINICAL_WRITE },
        loadComponent: () => import('./features/calendar/calendar').then((m) => m.Calendar),
      },
      {
        path: 'patients',
        canActivate: [roleGuard],
        data: { roles: CLINICAL_READ },
        loadComponent: () => import('./features/patients/patient-list').then((m) => m.PatientList),
      },
      {
        path: 'patients/:id',
        canActivate: [roleGuard],
        data: { roles: CLINICAL_READ },
        loadComponent: () => import('./features/patients/patient-detail').then((m) => m.PatientDetail),
      },
      {
        path: 'visits',
        canActivate: [roleGuard],
        data: { roles: CLINICAL_READ },
        loadComponent: () => import('./features/visits/visit-list').then((m) => m.VisitList),
      },
      {
        path: 'billing',
        canActivate: [roleGuard],
        data: { roles: BILLING_ROLES },
        loadComponent: () => import('./features/billing/billing').then((m) => m.Billing),
      },
      {
        path: 'expenses',
        canActivate: [roleGuard],
        data: { roles: FINANCE_ROLES },
        loadComponent: () => import('./features/expenses/expenses').then((m) => m.Expenses),
      },
      {
        path: 'reports',
        canActivate: [roleGuard],
        data: { roles: FINANCE_ROLES },
        loadComponent: () => import('./features/reports/reports').then((m) => m.Reports),
      },
      {
        path: 'inventory',
        loadComponent: () => import('./features/inventory/inventory').then((m) => m.Inventory),
      },
      {
        path: 'services',
        loadComponent: () => import('./features/services/services').then((m) => m.Services),
      },
      {
        path: 'users',
        canActivate: [roleGuard],
        data: { roles: ['admin'] },
        loadComponent: () => import('./features/users/users').then((m) => m.Users),
      },
      {
        path: 'departments',
        canActivate: [roleGuard],
        data: { roles: ['admin'] },
        loadComponent: () => import('./features/departments/departments').then((m) => m.Departments),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
