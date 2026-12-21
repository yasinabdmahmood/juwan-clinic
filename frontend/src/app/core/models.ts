export type Role = 'admin' | 'manager' | 'doctor' | 'receptionist' | 'accountant' | 'inventory';

export const ROLES: Role[] = ['admin', 'manager', 'doctor', 'receptionist', 'accountant', 'inventory'];

/** Mirrors the backend: who can open patient records, and who can change them. */
export const CLINICAL_READ: Role[] = ['admin', 'manager', 'doctor', 'receptionist', 'accountant'];
export const CLINICAL_WRITE: Role[] = ['admin', 'manager', 'doctor', 'receptionist'];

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

export type Gender = 'F' | 'M';
export type CaseStatus = 'open' | 'completed' | 'cancelled';

export interface PatientRow {
  id: number;
  file_number: string;
  full_name: string;
  phone: string;
  gender: Gender;
  birth_date: string | null;
  age: number | null;
  case_count: number;
  open_case_count: number;
  last_visit: string | null;
}

export interface Patient extends PatientRow {
  address: string;
  allergies: string;
  medical_history: string;
  notes: string;
  created_at: string;
}

export interface Case {
  id: number;
  patient: number;
  department: number;
  title: string;
  description: string;
  status: CaseStatus;
  practitioner: number | null;
  practitioner_name: string;
  started_on: string;
  visit_count: number;
  last_visit: string | null;
}

export interface Visit {
  id: number;
  case: number;
  visit_date: string;
  practitioner: number | null;
  practitioner_name: string;
  notes: string;
  patient_id: number;
  patient_name: string;
  patient_file_number: string;
  case_title: string;
  department: number;
}

export interface Practitioner {
  id: number;
  name: string;
  department_ids: number[];
}

export type AppointmentStatus = 'booked' | 'arrived' | 'cancelled' | 'no_show';

export interface Appointment {
  id: number;
  patient: number;
  patient_name: string;
  patient_file_number: string;
  patient_phone: string;
  department: number;
  practitioner: number;
  practitioner_name: string;
  case: number | null;
  case_title: string;
  start: string;
  end: string;
  status: AppointmentStatus;
  notes: string;
  visit: number | null;
}
