import { BILLING_ROLES, CLINICAL_READ, CLINICAL_WRITE, FINANCE_ROLES, Role } from '../core/models';

export interface NavItem {
  path: string;
  icon: string;
  label: string; // translation key
  roles?: Role[]; // omitted = everyone
}

export const NAV_ITEMS: NavItem[] = [
  { path: '/', icon: 'dashboard', label: 'nav.dashboard' },
  { path: '/calendar', icon: 'calendar_month', label: 'nav.calendar', roles: CLINICAL_WRITE },
  { path: '/patients', icon: 'personal_injury', label: 'nav.patients', roles: CLINICAL_READ },
  { path: '/visits', icon: 'event_note', label: 'nav.visits', roles: CLINICAL_READ },
  { path: '/billing', icon: 'receipt_long', label: 'nav.billing', roles: BILLING_ROLES },
  { path: '/expenses', icon: 'payments', label: 'nav.expenses', roles: FINANCE_ROLES },
  { path: '/reports', icon: 'monitoring', label: 'nav.reports', roles: FINANCE_ROLES },
  { path: '/inventory', icon: 'inventory_2', label: 'nav.inventory' },
  { path: '/services', icon: 'spa', label: 'nav.services' },
  { path: '/users', icon: 'group', label: 'nav.users', roles: ['admin'] },
  { path: '/departments', icon: 'apartment', label: 'nav.departments', roles: ['admin'] },
  { path: '/help', icon: 'help', label: 'nav.help' },
];
