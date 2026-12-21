export type Role = 'admin' | 'manager' | 'doctor' | 'receptionist' | 'accountant' | 'inventory';

export const ROLES: Role[] = ['admin', 'manager', 'doctor', 'receptionist', 'accountant', 'inventory'];

export interface Department {
  id: number;
  name_en: string;
  name_ar: string;
  is_active: boolean;
}

export interface Me {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  role: Role;
  departments: Department[];
  sees_all_departments: boolean;
}

export interface User {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  role: Role;
  department_ids: number[];
  is_active: boolean;
  last_login: string | null;
  password?: string;
}

export interface Page<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
