import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { catchError, debounceTime, of, switchMap, tap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { storedLanguage } from '../../core/language.service';
import { LookupsService } from '../../core/lookups.service';
import { FinanceReport, NamedAmount } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { AppDatePipe, dateLocale, toIsoDate } from '../../shared/dates';
import { DeptNamePipe } from '../../shared/dept-name.pipe';
import { MoneyPipe, QtyPipe } from '../../shared/money';
import { BarList, BarRow } from './bar-list';
import { TrendChart } from './trend-chart';

type Preset = 'thisMonth' | 'lastMonth' | 'last3' | 'thisYear' | 'custom';

const INCOME_COLOR = '#257de0';
const EXPENSE_COLOR = '#f47230';

function presetRange(p: Preset): [Date, Date] {
  const t = new Date();
  const y = t.getFullYear();
  const m = t.getMonth();
  switch (p) {
    case 'lastMonth':
      return [new Date(y, m - 1, 1), new Date(y, m, 0)];
    case 'last3':
      return [new Date(y, m - 2, 1), t];
    case 'thisYear':
      return [new Date(y, 0, 1), t];
    default:
      return [new Date(y, m, 1), t];
  }
}

@Component({
  selector: 'app-reports',
  imports: [
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatButtonToggleModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    MatSlideToggleModule,
    TranslatePipe,
    AppDatePipe,
    DeptNamePipe,
    MoneyPipe,
    QtyPipe,
    BarList,
    TrendChart,
  ],
  templateUrl: './reports.html',
  styleUrl: './reports.scss',
})
export class Reports {
  private api = inject(ApiService);
  private t = inject(TranslateService);
  private notify = inject(NotifyService);
  protected lookups = inject(LookupsService);
  protected ar = storedLanguage() === 'ar';
  protected locale = dateLocale();
  protected incomeColor = INCOME_COLOR;
  protected expenseColor = EXPENSE_COLOR;

  protected preset = signal<Preset>('last3');
  protected from = signal<Date>(presetRange('last3')[0]);
  protected to = signal<Date>(presetRange('last3')[1]);
  protected department = signal<number | null>(null);
  protected loading = signal(false);
  protected exporting = signal(false);
  protected showTable = signal(false);

  private query = computed(() => ({
    from: toIsoDate(this.from()),
    to: toIsoDate(this.to()),
    department: this.department(),
  }));

  protected report = toSignal(
    toObservable(this.query).pipe(
      debounceTime(200),
      tap(() => this.loading.set(true)),
      switchMap((q) =>
        this.api.report(q).pipe(
          catchError((e) => {
            this.notify.error(e);
            return of(null);
          }),
        ),
      ),
      tap(() => this.loading.set(false)),
    ),
  );

  protected num = (v: string | number | undefined) => Number(v ?? 0);

  protected periodLabels = computed(() => {
    const r = this.report();
    if (!r) return [];
    const opts: Intl.DateTimeFormatOptions =
      r.group === 'day' ? { day: 'numeric', month: 'short' } : { month: 'short', year: 'numeric' };
    const f = new Intl.DateTimeFormat(this.locale, opts);
    return r.series.map((s) => f.format(new Date((r.group === 'day' ? s.period : s.period + '-01') + 'T00:00')));
  });

  protected trend = computed(() => {
    const r = this.report();
    if (!r) return [];
    return [
      { label: this.t.instant('reports.income'), values: r.series.map((s) => +s.income), color: INCOME_COLOR },
      { label: this.t.instant('reports.expenses'), values: r.series.map((s) => +s.expenses), color: EXPENSE_COLOR, dashed: true },
    ];
  });

  private name = (r: NamedAmount) => (this.ar ? r.name_ar : r.name_en) || r.name_en || r.name || '—';

  protected byDepartment = computed<BarRow[]>(() =>
    (this.report()?.by_department ?? []).map((r) => ({ label: this.name(r), value: +r.amount })),
  );
  protected byService = computed<BarRow[]>(() =>
    (this.report()?.by_service ?? []).map((r) => ({
      label: this.name(r),
      value: +r.amount,
      note: this.t.instant('reports.times', { n: r.count }),
    })),
  );
  protected byPractitioner = computed<BarRow[]>(() =>
    (this.report()?.by_practitioner ?? []).map((r) => ({ label: r.name ?? '—', value: +r.amount })),
  );
  protected byCategory = computed<BarRow[]>(() =>
    (this.report()?.expenses_by_category ?? []).map((r) => ({ label: this.name(r), value: +r.amount })),
  );

  protected setPreset(p: Preset) {
    this.preset.set(p);
    if (p === 'custom') return;
    const [a, b] = presetRange(p);
    this.from.set(a);
    this.to.set(b);
  }

  protected setFrom(d: Date | null) {
    if (d) {
      this.preset.set('custom');
      this.from.set(d);
    }
  }

  protected setTo(d: Date | null) {
    if (d) {
      this.preset.set('custom');
      this.to.set(d);
    }
  }

  protected exportExcel() {
    const q = { ...this.query(), lang: storedLanguage() };
    this.exporting.set(true);
    this.api.reportExcel(q).subscribe({
      next: (blob) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `clinic-report-${q.from}-to-${q.to}.xlsx`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        this.exporting.set(false);
      },
      error: (e) => {
        this.exporting.set(false);
        this.notify.error(e);
      },
    });
  }

  protected itemName(r: { name_en: string; name_ar: string }) {
    return (this.ar ? r.name_ar : r.name_en) || r.name_en;
  }

  protected rowsOf(r: FinanceReport) {
    return r.series.map((s, i) => ({ label: this.periodLabels()[i], income: +s.income, expenses: +s.expenses }));
  }
}
