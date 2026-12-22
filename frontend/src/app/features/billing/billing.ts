import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { ActivatedRoute } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { catchError, combineLatest, debounceTime, of, switchMap, tap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { LookupsService } from '../../core/lookups.service';
import { Invoice, Page } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { AppDatePipe, toIsoDate } from '../../shared/dates';
import { DeptNamePipe } from '../../shared/dept-name.pipe';
import { MoneyPipe } from '../../shared/money';
import { InvoiceDialog } from './invoice-dialog';
import { RateChip } from './rate-chip';

const EMPTY: Page<Invoice> = { count: 0, next: null, previous: null, results: [] };

@Component({
  selector: 'app-billing',
  imports: [
    FormsModule,
    MatTableModule,
    MatPaginatorModule,
    MatButtonModule,
    MatChipsModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatProgressBarModule,
    TranslatePipe,
    AppDatePipe,
    DeptNamePipe,
    MoneyPipe,
    RateChip,
  ],
  template: `
    <div class="page">
      <div class="page-header">
        <h1>{{ 'billing.title' | translate }}</h1>
        <app-rate-chip />
      </div>

      <div class="surface-card">
        <div class="row g-2 align-items-center" role="search">
          <mat-form-field class="col-12 col-md-4" subscriptSizing="dynamic">
            <mat-label>{{ 'billing.search' | translate }}</mat-label>
            <mat-icon matPrefix aria-hidden="true">search</mat-icon>
            <input matInput [ngModel]="search()" (ngModelChange)="set(search, $event)" />
          </mat-form-field>
          <mat-form-field class="col-12 col-md-3" subscriptSizing="dynamic">
            <mat-label>{{ 'patients.department' | translate }}</mat-label>
            <mat-select [ngModel]="department()" (ngModelChange)="set(department, $event)">
              <mat-option [value]="null">{{ 'common.all' | translate }}</mat-option>
              @for (d of lookups.departments(); track d.id) {
                <mat-option [value]="d.id">{{ d | deptName }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field class="col-12 col-md-5 col-xl-3" subscriptSizing="dynamic">
            <mat-label>{{ 'visits.dates' | translate }}</mat-label>
            <mat-date-range-input [rangePicker]="range">
              <input matStartDate [ngModel]="dateFrom()" (ngModelChange)="set(dateFrom, $event)" [placeholder]="'common.from' | translate" />
              <input matEndDate [ngModel]="dateTo()" (ngModelChange)="set(dateTo, $event)" [placeholder]="'common.to' | translate" />
            </mat-date-range-input>
            <mat-datepicker-toggle matIconSuffix [for]="range" />
            <mat-date-range-picker #range />
          </mat-form-field>
          <div class="col-12 col-xl-2">
            <mat-chip-listbox [value]="status()" (change)="set(status, $event.value ?? 'open')" [attr.aria-label]="'billing.show' | translate">
              <mat-chip-option value="open">{{ 'billing.open' | translate }}</mat-chip-option>
              <mat-chip-option value="paid">{{ 'billStatus.paid' | translate }}</mat-chip-option>
              <mat-chip-option value="">{{ 'common.all' | translate }}</mat-chip-option>
            </mat-chip-listbox>
          </div>
        </div>

        @if (loading()) {
          <mat-progress-bar mode="indeterminate" [attr.aria-label]="'common.loading' | translate" />
        }

        <table mat-table [dataSource]="page().results" class="mt-2 clickable" [attr.aria-label]="'billing.title' | translate">
          <ng-container matColumnDef="number">
            <th mat-header-cell *matHeaderCellDef>{{ 'billing.number' | translate }}</th>
            <td mat-cell *matCellDef="let i">
              <button class="link" (click)="$event.stopPropagation(); open(i)">{{ i.number }}</button>
            </td>
          </ng-container>
          <ng-container matColumnDef="date">
            <th mat-header-cell *matHeaderCellDef>{{ 'visits.date' | translate }}</th>
            <td mat-cell *matCellDef="let i">{{ i.visit_date | appDate }}</td>
          </ng-container>
          <ng-container matColumnDef="patient">
            <th mat-header-cell *matHeaderCellDef>{{ 'visits.patient' | translate }}</th>
            <td mat-cell *matCellDef="let i">
              <bdi>{{ i.patient_name }}</bdi>
              <div class="muted">{{ i.patient_file_number }}</div>
            </td>
          </ng-container>
          <ng-container matColumnDef="department">
            <th mat-header-cell *matHeaderCellDef>{{ 'patients.department' | translate }}</th>
            <td mat-cell *matCellDef="let i">{{ lookups.department(i.department) | deptName }}</td>
          </ng-container>
          <ng-container matColumnDef="total">
            <th mat-header-cell *matHeaderCellDef class="num">{{ 'billing.total' | translate }}</th>
            <td mat-cell *matCellDef="let i" class="num">{{ i.total_iqd | money }}</td>
          </ng-container>
          <ng-container matColumnDef="balance">
            <th mat-header-cell *matHeaderCellDef class="num">{{ 'billing.balance' | translate }}</th>
            <td mat-cell *matCellDef="let i" class="num" [class.owed]="+i.balance_iqd > 0">{{ i.balance_iqd | money }}</td>
          </ng-container>
          <ng-container matColumnDef="status">
            <th mat-header-cell *matHeaderCellDef>{{ 'billing.status' | translate }}</th>
            <td mat-cell *matCellDef="let i">
              <span [class]="'bill-status bill-status-' + i.status">{{ 'billStatus.' + i.status | translate }}</span>
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr>
          <tr mat-row *matRowDef="let row; columns: columns" (click)="open(row)"></tr>
          <tr class="mat-row" *matNoDataRow>
            <td class="empty" [attr.colspan]="columns.length">{{ 'common.noResults' | translate }}</td>
          </tr>
        </table>
        <mat-paginator
          [length]="page().count"
          [pageIndex]="pageIndex()"
          [pageSize]="pageSize()"
          [pageSizeOptions]="[10, 25, 50]"
          (page)="onPage($event)"
        />
      </div>
    </div>
  `,
  styles: `
    .muted { color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-small); }
    .num { text-align: end; white-space: nowrap; }
    .owed { color: var(--mat-sys-error); font-weight: 500; }
    .link { background: none; border: none; padding: 0; color: var(--mat-sys-primary); font: inherit; font-weight: 500; cursor: pointer; text-decoration: underline; }
    .clickable tr.mat-mdc-row { cursor: pointer; }
    .clickable tr.mat-mdc-row:hover { background: var(--mat-sys-surface-container-low); }
    .empty { padding: 32px; text-align: center; color: var(--mat-sys-on-surface-variant); }
  `,
})
export class Billing {
  private api = inject(ApiService);
  private dialog = inject(MatDialog);
  private notify = inject(NotifyService);
  protected lookups = inject(LookupsService);
  protected columns = ['number', 'date', 'patient', 'department', 'total', 'balance', 'status'];

  protected search = signal('');
  protected department = signal<number | null>(null);
  protected dateFrom = signal<Date | null>(null);
  protected dateTo = signal<Date | null>(null);
  protected status = signal<string>('open');
  protected pageIndex = signal(0);
  protected pageSize = signal(25);
  protected loading = signal(false);
  private reload = signal(0);

  private query = computed(() => ({
    search: this.search(),
    department: this.department(),
    date_from: toIsoDate(this.dateFrom()),
    date_to: toIsoDate(this.dateTo()),
    status: this.status(),
    page: this.pageIndex() + 1,
    page_size: this.pageSize(),
  }));

  protected page = toSignal(
    combineLatest([toObservable(this.query), toObservable(this.reload)]).pipe(
      debounceTime(250),
      tap(() => this.loading.set(true)),
      switchMap(([q]) =>
        this.api.invoices(q).pipe(
          catchError((e) => {
            this.notify.error(e);
            return of(EMPTY);
          }),
        ),
      ),
      tap(() => this.loading.set(false)),
    ),
    { initialValue: EMPTY },
  );

  constructor() {
    // /billing?invoice=12 opens that bill straight away.
    const id = inject(ActivatedRoute).snapshot.queryParamMap.get('invoice');
    if (id) setTimeout(() => this.open({ id: +id } as Invoice));
  }

  protected set<T>(s: { set: (v: T) => void }, v: T) {
    s.set(v);
    this.pageIndex.set(0);
  }

  protected onPage(e: PageEvent) {
    this.pageIndex.set(e.pageIndex);
    this.pageSize.set(e.pageSize);
  }

  protected open(i: Invoice) {
    const ref = this.dialog.open(InvoiceDialog, { data: i.id, width: '760px', maxWidth: '95vw' });
    ref.afterClosed().subscribe(() => ref.componentInstance.changed && this.reload.update((n) => n + 1));
  }
}
