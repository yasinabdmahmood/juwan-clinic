import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Appointment, Case, Department, Page, Patient, PatientRow, Practitioner, User, Visit } from './models';

export type Query = Record<string, string | number | boolean | null | undefined>;

function params(obj: Record<string, string | number | boolean | null | undefined>): HttpParams {
  let p = new HttpParams();
  for (const [k, v] of Object.entries(obj)) {
    if (v !== null && v !== undefined && v !== '') p = p.set(k, String(v));
  }
  return p;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  // Departments
  departments(query: { search?: string; is_active?: boolean } = {}) {
    return this.http.get<Department[]>('/api/departments/', { params: params(query) });
  }
  createDepartment(d: Partial<Department>) {
    return this.http.post<Department>('/api/departments/', d);
  }
  updateDepartment(id: number, d: Partial<Department>) {
    return this.http.patch<Department>(`/api/departments/${id}/`, d);
  }

  // Users
  users(query: { page?: number; page_size?: number; search?: string; role?: string; is_active?: boolean | '' }) {
    return this.http.get<Page<User>>('/api/users/', { params: params(query) });
  }
  createUser(u: Partial<User>) {
    return this.http.post<User>('/api/users/', u);
  }
  updateUser(id: number, u: Partial<User>) {
    return this.http.patch<User>(`/api/users/${id}/`, u);
  }
  setUserPassword(id: number, password: string) {
    return this.http.post(`/api/users/${id}/set-password/`, { password });
  }

  // Practitioners (doctors), for pickers
  practitioners(department?: number | null) {
    return this.http.get<Practitioner[]>('/api/practitioners/', { params: params({ department }) });
  }

  // Patients
  patients(query: Query) {
    return this.http.get<Page<PatientRow>>('/api/patients/', { params: params(query) });
  }
  patient(id: number) {
    return this.http.get<Patient>(`/api/patients/${id}/`);
  }
  createPatient(p: Partial<Patient>) {
    return this.http.post<Patient>('/api/patients/', p);
  }
  updatePatient(id: number, p: Partial<Patient>) {
    return this.http.patch<Patient>(`/api/patients/${id}/`, p);
  }

  // Cases
  cases(query: Query) {
    return this.http.get<Case[]>('/api/cases/', { params: params(query) });
  }
  createCase(c: Partial<Case>) {
    return this.http.post<Case>('/api/cases/', c);
  }
  updateCase(id: number, c: Partial<Case>) {
    return this.http.patch<Case>(`/api/cases/${id}/`, c);
  }

  // Visits
  visits(query: Query) {
    return this.http.get<Page<Visit>>('/api/visits/', { params: params(query) });
  }
  createVisit(v: Partial<Visit>) {
    return this.http.post<Visit>('/api/visits/', v);
  }
  updateVisit(id: number, v: Partial<Visit>) {
    return this.http.patch<Visit>(`/api/visits/${id}/`, v);
  }
  deleteVisit(id: number) {
    return this.http.delete(`/api/visits/${id}/`);
  }

  // Appointments
  appointments(query: Query) {
    return this.http.get<Appointment[]>('/api/appointments/', { params: params(query) });
  }
  createAppointment(a: Partial<Appointment>) {
    return this.http.post<Appointment>('/api/appointments/', a);
  }
  updateAppointment(id: number, a: Partial<Appointment>) {
    return this.http.patch<Appointment>(`/api/appointments/${id}/`, a);
  }
  checkIn(id: number, body: { case?: number | null; new_case_title?: string }) {
    return this.http.post<Appointment>(`/api/appointments/${id}/check-in/`, body);
  }
}
