import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TranslatePipe } from '@ngx-translate/core';
import { catchError, combineLatest, debounceTime, filter, of, switchMap, tap } from 'rxjs';
import { confirm } from '../../shared/confirm-dialog';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { LookupsService } from '../../core/lookups.service';
import { Expense, ExpenseCategory, Page } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { AppDatePipe, toIsoDate } from '../../shared/dates';
import { DeptNamePipe } from '../../shared/dept-name.pipe';
import { LocalNamePipe, MoneyPipe } from '../../shared/money';
import { RateChip } from '../billing/rate-chip';
import { CategoriesDialog } from './categories-dialog';
import { ExpenseDialog } from './expense-dialog';

const EMPTY: Page<Expense> = { count: 0, next: null, previous: null, results: [] };

@Component({
  selector: 'app-expenses',
  imports: [
    FormsModule,
    MatTableModule,
    MatPaginatorModule,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatProgressBarModule,
    MatTooltipModule,
    TranslatePipe,
    AppDatePipe,
    DeptNamePipe,
    LocalNamePipe,
    MoneyPipe,
    RateChip,
  ],
  template: `
    <div class="page">
      <div class="page-header">
        <h1>{{ 'expenses.title' | translate }}</h1>
        <div class="actions">
          <app-rate-chip />
          @if (isAdmin) {
            <button mat-stroked-button (click)="manageCategories()">
              <mat-icon>category</mat-icon>
              {{ 'expenses.categories' | translate }}
            </button>
          }
          <button mat-flat-button (click)="edit(null)">
            <mat-icon>add</mat-icon>
            {{ 'expenses.add' | translate }}
          </button>
        </div>
      </div>

      <div class="surface-card">
        <div class="row g-2 align-items-center" role="search">
          <mat-form-field class="col-12 col-md-3" subscriptSizing="dynamic">
            <mat-label>{{ 'expenses.search' | translate }}</mat-label>
            <mat-icon matPrefix aria-hidden="true">search</mat-icon>
            <input matInput [ngModel]="search()" (ngModelChange)="set(search, $event)" />
          </mat-form-field>
          <mat-form-field class="col-12 col-md-3" subscriptSizing="dynamic">
            <mat-label>{{ 'expenses.category' | translate }}</mat-label>
            <mat-select [ngModel]="category()" (ngModelChange)="set(category, $event)">
              <mat-option [value]="null">{{ 'common.all' | translate }}</mat-option>
              @for (c of categories(); track c.id) {
                <mat-option [value]="c.id">{{ c | localName }}</mat-option>
              }
            </mat-select>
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
          <mat-form-field class="col-12 col-md-3" subscriptSizing="dynamic">
            <mat-label>{{ 'visits.dates' | translate }}</mat-label>
            <mat-date-range-input [rangePicker]="range">
              <input matStartDate [ngModel]="dateFrom()" (ngModelChange)="set(dateFrom, $event)" [placeholder]="'common.from' | translate" />
              <input matEndDate [ngModel]="dateTo()" (ngModelChange)="set(dateTo, $event)" [placeholder]="'common.to' | translate" />
            </mat-date-range-input>
            <mat-datepicker-toggle matIconSuffix [for]="range" />
            <mat-date-range-picker #range />
          </mat-form-field>
        </div>

        @if (loading()) {
          <mat-progress-bar mode="indeterminate" [attr.aria-label]="'common.loading' | translate" />
        }

        <table mat-table [dataSource]="page().results" class="mt-2" [attr.aria-label]="'expenses.title' | translate">
          <ng-container matColumnDef="date">
            <th mat-header-cell *matHeaderCellDef>{{ 'expenses.date' | translate }}</th>
            <td mat-cell *matCellDef="let e" class="nowrap">{{ e.date | appDate }}</td>
          </ng-container>
          <ng-container matColumnDef="category">
            <th mat-header-cell *matHeaderCellDef>{{ 'expenses.category' | translate }}</th>
            <td mat-cell *matCellDef="let e">{{ { name_en: e.category_name_en, name_ar: e.category_name_ar } | localName }}</td>
          </ng-container>
          <ng-container matColumnDef="description">
            <th mat-header-cell *matHeaderCellDef>{{ 'expenses.description' | translate }}</th>
            <td mat-cell *matCellDef="let e"><bdi>{{ e.description || '—' }}</bdi></td>
          </ng-container>
          <ng-container matColumnDef="department">
            <th mat-header-cell *matHeaderCellDef>{{ 'patients.department' | translate }}</th>
            <td mat-cell *matCellDef="let e">
              {{ e.department ? (lookups.department(e.department) | deptName) : ('expenses.wholeClinic' | translate) }}
            </td>
          </ng-container>
          <ng-container matColumnDef="amount">
            <th mat-header-cell *matHeaderCellDef class="num">{{ 'billing.amount' | translate }}</th>
            <td mat-cell *matCellDef="let e" class="num">
              {{ e.amount | money: e.currency }}
              @if (e.currency === 'USD') {
                <div class="muted">{{ e.amount_iqd | money }}</div>
              }
            </td>
          </ng-container>
          <ng-container matColumnDef="actions">
            <th mat-header-cell *matHeaderCellDef><span class="visually-hidden">{{ 'common.actions' | translate }}</span></th>
            <td mat-cell *matCellDef="let e" class="actions-cell">
              @if (e.from_stock) {
                <mat-icon class="muted" [matTooltip]="'expenses.fromStock' | translate" [attr.aria-label]="'expenses.fromStock' | translate">inventory_2</mat-icon>
              } @else {
                <button mat-icon-button (click)="edit(e)" [attr.aria-label]="'common.edit' | translate"><mat-icon>edit</mat-icon></button>
                <button mat-icon-button (click)="remove(e)" [attr.aria-label]="'common.delete' | translate"><mat-icon>delete</mat-icon></button>
              }
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr>
          <tr mat-row *matRowDef="let row; columns: columns"></tr>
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
    .actions { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
    .muted { color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-small); }
    .num { text-align: end; white-space: nowrap; }
    .nowrap { white-space: nowrap; }
    .actions-cell { text-align: end; white-space: nowrap; }
    .empty { padding: 32px; text-align: center; color: var(--mat-sys-on-surface-variant); }
  `,
})
export class Expenses {
  private api = inject(ApiService);
  private dialog = inject(MatDialog);
  private notify = inject(NotifyService);
  protected lookups = inject(LookupsService);
  protected isAdmin = inject(AuthService).hasRole('admin');
  protected columns = ['date', 'category', 'description', 'department', 'amount', 'actions'];

  protected search = signal('');
  protected category = signal<number | null>(null);
  protected department = signal<number | null>(null);
  protected dateFrom = signal<Date | null>(null);
  protected dateTo = signal<Date | null>(null);
  protected pageIndex = signal(0);
  protected pageSize = signal(25);
  protected loading = signal(false);
  private reload = signal(0);

  protected categories = toSignal(
    toObservable(this.reload).pipe(switchMap(() => this.api.expenseCategories())),
    { initialValue: [] as ExpenseCategory[] },
  );

  private query = computed(() => ({
    search: this.search(),
    category: this.category(),
    department: this.department(),
    date_from: toIsoDate(this.dateFrom()),
    date_to: toIsoDate(this.dateTo()),
    page: this.pageIndex() + 1,
    page_size: this.pageSize(),
  }));

  protected page = toSignal(
    combineLatest([toObservable(this.query), toObservable(this.reload)]).pipe(
      debounceTime(250),
      tap(() => this.loading.set(true)),
      switchMap(([q]) =>
        this.api.expenses(q).pipe(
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

  protected set<T>(s: { set: (v: T) => void }, v: T) {
    s.set(v);
    this.pageIndex.set(0);
  }

  protected onPage(e: PageEvent) {
    this.pageIndex.set(e.pageIndex);
    this.pageSize.set(e.pageSize);
  }

  protected edit(e: Expense | null) {
    this.dialog
      .open(ExpenseDialog, { data: e, width: '560px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((saved) => {
        if (saved) {
          this.notify.success('common.saved');
          this.reload.update((n) => n + 1);
        }
      });
  }

  protected remove(e: Expense) {
    confirm(this.dialog, { title: 'expenses.deleteTitle', message: 'expenses.deleteMessage' })
      .pipe(filter(Boolean), switchMap(() => this.api.deleteExpense(e.id)))
      .subscribe({
      next: () => {
        this.notify.success('expenses.deleted');
        this.reload.update((n) => n + 1);
      },
      error: (err) => this.notify.error(err),
    });
  }

  protected manageCategories() {
    this.dialog
      .open(CategoriesDialog, { width: '720px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe(() => this.reload.update((n) => n + 1));
  }
}
