import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { catchError, of } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { LookupsService } from '../../core/lookups.service';
import { BILLING_ROLES, CLINICAL_WRITE } from '../../core/models';
import { AppDatePipe } from '../../shared/dates';
import { DeptNamePipe } from '../../shared/dept-name.pipe';
import { LocalNamePipe, MoneyPipe, QtyPipe } from '../../shared/money';

interface StockRow {
  id: number;
  name_en: string;
  name_ar: string;
  unit: string;
  quantity: string;
  low_stock_level: string;
  expiry_date: string | null;
}

interface DashboardData {
  date: string;
  appointments_today?: {
    id: number;
    start: string;
    end: string;
    status: string;
    department: number;
    patient_id: number;
    patient_name: string;
    practitioner_name: string;
  }[];
  patients?: number;
  visits_today?: number;
  visits_month?: number;
  billing?: { open_bills: number; outstanding: string; collected_today: string };
  month?: { collected: string; expenses: string; profit: string };
  stock: {
    low: number;
    expiring: number;
    items?: number;
    low_items?: StockRow[];
    expiring_items?: StockRow[];
  };
}

@Component({
  selector: 'app-dashboard',
  imports: [MatButtonModule, MatIconModule, MatProgressBarModule, RouterLink, TranslatePipe, AppDatePipe, DeptNamePipe, MoneyPipe, QtyPipe, LocalNamePipe],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  protected auth = inject(AuthService);
  protected lookups = inject(LookupsService);
  protected canBook = this.auth.hasRole(...CLINICAL_WRITE);
  protected canBill = this.auth.hasRole(...BILLING_ROLES);
  protected data = toSignal(
    inject(HttpClient)
      .get<DashboardData>('/api/dashboard/')
      .pipe(catchError(() => of(null))),
  );
  protected num = Number;
}
