import { Role } from '../core/models';

export interface NavItem {
  path: string;
  icon: string;
  label: string; // translation key
  roles?: Role[]; // omitted = everyone
}

// Later steps add Patients, Calendar, Inventory, Finance and Reports here.
export const NAV_ITEMS: NavItem[] = [
  { path: '/', icon: 'dashboard', label: 'nav.dashboard' },
  { path: '/users', icon: 'group', label: 'nav.users', roles: ['admin'] },
  { path: '/departments', icon: 'apartment', label: 'nav.departments', roles: ['admin'] },
];
