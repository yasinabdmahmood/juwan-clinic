import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Department, Page, User } from './models';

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
}
