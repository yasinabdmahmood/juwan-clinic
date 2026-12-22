import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  Appointment, Case, Currency, Department, DiscountKind, Expense, ExpenseCategory, FinanceReport, InventoryAlerts, Invoice,
  Item, Page, Patient, PatientRow, PaymentMethod, Practitioner, Service, StockMovement, User, Visit,
} from './models';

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

  // Inventory
  items(query: Query) {
    return this.http.get<Page<Item>>('/api/items/', { params: params(query) });
  }
  createItem(i: Partial<Item> & { opening_quantity?: string; opening_unit_cost?: string; opening_currency?: string }) {
    return this.http.post<Item>('/api/items/', i);
  }
  updateItem(id: number, i: Partial<Item>) {
    return this.http.patch<Item>(`/api/items/${id}/`, i);
  }
  units() {
    return this.http.get<{ value: string; label: string }[]>('/api/items/units/');
  }
  inventoryAlerts() {
    return this.http.get<InventoryAlerts>('/api/items/alerts/');
  }
  purchase(itemId: number, body: { quantity: string; unit_cost: string; currency: string; date: string; supplier?: string; expiry_date?: string | null }) {
    return this.http.post(`/api/items/${itemId}/purchase/`, body);
  }
  adjustStock(itemId: number, body: { new_quantity: string; note: string }) {
    return this.http.post(`/api/items/${itemId}/adjust/`, body);
  }
  movements(itemId: number) {
    return this.http.get<StockMovement[]>(`/api/items/${itemId}/movements/`);
  }

  // Services
  services(query: Query = {}) {
    return this.http.get<Service[]>('/api/services/', { params: params(query) });
  }
  createService(s: Partial<Service>) {
    return this.http.post<Service>('/api/services/', s);
  }
  updateService(id: number, s: Partial<Service>) {
    return this.http.patch<Service>(`/api/services/${id}/`, s);
  }

  // Exchange rate
  exchangeRate() {
    return this.http.get<{ iqd_per_usd: string; effective_from: string | null; can_edit: boolean }>('/api/exchange-rate/');
  }
  setExchangeRate(iqd_per_usd: string) {
    return this.http.post<{ iqd_per_usd: string; effective_from: string | null; can_edit: boolean }>('/api/exchange-rate/', { iqd_per_usd });
  }

  // Billing
  invoices(query: Query) {
    return this.http.get<Page<Invoice>>('/api/invoices/', { params: params(query) });
  }
  invoice(id: number) {
    return this.http.get<Invoice>(`/api/invoices/${id}/`);
  }
  invoiceForVisit(visitId: number) {
    return this.http.get<Page<Invoice>>('/api/invoices/', { params: params({ visit: visitId }) });
  }
  setDiscount(id: number, discount_kind: DiscountKind, discount_value: string) {
    return this.http.patch<Invoice>(`/api/invoices/${id}/`, { discount_kind, discount_value });
  }
  pay(id: number, body: { amount: string; currency: Currency; method: PaymentMethod; date?: string; note?: string }) {
    return this.http.post<Invoice>(`/api/invoices/${id}/pay/`, body);
  }
  deletePayment(id: number) {
    return this.http.delete(`/api/payments/${id}/`);
  }

  // Expenses
  expenses(query: Query) {
    return this.http.get<Page<Expense>>('/api/expenses/', { params: params(query) });
  }
  createExpense(e: Partial<Expense>) {
    return this.http.post<Expense>('/api/expenses/', e);
  }
  updateExpense(id: number, e: Partial<Expense>) {
    return this.http.patch<Expense>(`/api/expenses/${id}/`, e);
  }
  deleteExpense(id: number) {
    return this.http.delete(`/api/expenses/${id}/`);
  }
  expenseCategories() {
    return this.http.get<ExpenseCategory[]>('/api/expense-categories/');
  }
  createExpenseCategory(c: Partial<ExpenseCategory>) {
    return this.http.post<ExpenseCategory>('/api/expense-categories/', c);
  }
  updateExpenseCategory(id: number, c: Partial<ExpenseCategory>) {
    return this.http.patch<ExpenseCategory>(`/api/expense-categories/${id}/`, c);
  }

  // Reports
  report(query: Query) {
    return this.http.get<FinanceReport>('/api/reports/', { params: params(query) });
  }
  reportExcel(query: Query) {
    return this.http.get('/api/reports/', { params: params({ ...query, export: 'xlsx' }), responseType: 'blob' });
  }
}
