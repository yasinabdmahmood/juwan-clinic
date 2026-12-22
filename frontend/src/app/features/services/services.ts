import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTableModule } from '@angular/material/table';
import { TranslatePipe } from '@ngx-translate/core';
import { catchError, debounceTime, of, switchMap, tap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { LookupsService } from '../../core/lookups.service';
import { PRICE_EDITORS, Service } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { DeptNamePipe } from '../../shared/dept-name.pipe';
import { LocalNamePipe, MoneyPipe, QtyPipe } from '../../shared/money';
import { ServiceDialog } from './service-dialog';

@Component({
  selector: 'app-services',
  imports: [
    FormsModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatProgressBarModule,
    TranslatePipe,
    DeptNamePipe,
    MoneyPipe,
    QtyPipe,
    LocalNamePipe,
  ],
  template: `
    <div class="page">
      <div class="page-header">
        <h1>{{ 'services.title' | translate }}</h1>
        @if (canEdit) {
          <button mat-flat-button (click)="edit(null)">
            <mat-icon>add</mat-icon>
            {{ 'services.add' | translate }}
          </button>
        }
      </div>

      <div class="surface-card">
        <div class="row g-2 align-items-center" role="search">
          <mat-form-field class="col-12 col-md-5" subscriptSizing="dynamic">
            <mat-label>{{ 'services.search' | translate }}</mat-label>
            <mat-icon matPrefix aria-hidden="true">search</mat-icon>
            <input matInput [ngModel]="search()" (ngModelChange)="search.set($event)" />
          </mat-form-field>
          <mat-form-field class="col-12 col-md-4" subscriptSizing="dynamic">
            <mat-label>{{ 'patients.department' | translate }}</mat-label>
            <mat-select [ngModel]="department()" (ngModelChange)="department.set($event)">
              <mat-option [value]="null">{{ 'common.all' | translate }}</mat-option>
              @for (d of lookups.departments(); track d.id) {
                <mat-option [value]="d.id">{{ d | deptName }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <div class="col-12 col-md-3">
            <mat-slide-toggle [ngModel]="showInactive()" (ngModelChange)="showInactive.set($event)">
              {{ 'services.showInactive' | translate }}
            </mat-slide-toggle>
          </div>
        </div>

        @if (loading()) {
          <mat-progress-bar mode="indeterminate" [attr.aria-label]="'common.loading' | translate" />
        }

        <table mat-table [dataSource]="rows()" class="mt-2" [attr.aria-label]="'services.title' | translate">
          <ng-container matColumnDef="name">
            <th mat-header-cell *matHeaderCellDef>{{ 'services.service' | translate }}</th>
            <td mat-cell *matCellDef="let s">
              <div class="name">{{ s | localName }}</div>
              @if (!s.is_active) {
                <div class="muted">{{ 'services.inactive' | translate }}</div>
              }
            </td>
          </ng-container>
          <ng-container matColumnDef="department">
            <th mat-header-cell *matHeaderCellDef>{{ 'patients.department' | translate }}</th>
            <td mat-cell *matCellDef="let s">{{ lookups.department(s.department) | deptName }}</td>
          </ng-container>
          <ng-container matColumnDef="price">
            <th mat-header-cell *matHeaderCellDef>{{ 'services.price' | translate }}</th>
            <td mat-cell *matCellDef="let s" class="price">{{ s.price | money: s.currency }}</td>
          </ng-container>
          <ng-container matColumnDef="duration">
            <th mat-header-cell *matHeaderCellDef>{{ 'services.duration' | translate }}</th>
            <td mat-cell *matCellDef="let s" class="nowrap">{{ 'services.minutes' | translate: { n: s.duration_minutes } }}</td>
          </ng-container>
          <ng-container matColumnDef="items">
            <th mat-header-cell *matHeaderCellDef>{{ 'services.defaultItems' | translate }}</th>
            <td mat-cell *matCellDef="let s">
              @for (r of s.default_items; track r.item; let last = $last) {
                <span class="chip">{{ r | localName }} × {{ r.quantity | qty }}</span>
              } @empty {
                <span class="muted">—</span>
              }
            </td>
          </ng-container>
          <ng-container matColumnDef="actions">
            <th mat-header-cell *matHeaderCellDef>
              <span class="visually-hidden">{{ 'common.actions' | translate }}</span>
            </th>
            <td mat-cell *matCellDef="let s" class="actions-cell">
              @if (canEdit) {
                <button mat-icon-button (click)="edit(s)" [attr.aria-label]="'common.editItem' | translate: { name: (s | localName) }">
                  <mat-icon>edit</mat-icon>
                </button>
              }
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr>
          <tr mat-row *matRowDef="let row; columns: columns"></tr>
          <tr class="mat-row" *matNoDataRow>
            <td class="empty" [attr.colspan]="columns.length">{{ 'common.noResults' | translate }}</td>
          </tr>
        </table>
      </div>
    </div>
  `,
  styles: `
    .name { font-weight: 500; }
    .price { font-weight: 500; white-space: nowrap; }
    .nowrap { white-space: nowrap; }
    .muted { color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-small); }
    .chip {
      display: inline-block;
      margin: 2px;
      margin-inline-end: 4px;
      padding: 2px 8px;
      border-radius: 8px;
      background: var(--mat-sys-surface-container-high);
      font: var(--mat-sys-body-small);
    }
    .actions-cell { text-align: end; }
    .empty { padding: 32px; text-align: center; color: var(--mat-sys-on-surface-variant); }
  `,
})
export class Services {
  private api = inject(ApiService);
  private dialog = inject(MatDialog);
  private notify = inject(NotifyService);
  protected lookups = inject(LookupsService);
  protected canEdit = inject(AuthService).hasRole(...PRICE_EDITORS);
  protected columns = ['name', 'department', 'price', 'duration', 'items', 'actions'];

  protected search = signal('');
  protected department = signal<number | null>(null);
  protected showInactive = signal(false);
  protected loading = signal(false);
  private reload = signal(0);

  private query = computed(() => ({
    search: this.search(),
    department: this.department(),
    is_active: this.showInactive() ? null : true,
    _r: this.reload(),
  }));

  protected rows = toSignal(
    toObservable(this.query).pipe(
      debounceTime(200),
      tap(() => this.loading.set(true)),
      switchMap(({ _r, ...q }) =>
        this.api.services(q).pipe(
          catchError((e) => {
            this.notify.error(e);
            return of([] as Service[]);
          }),
        ),
      ),
      tap(() => this.loading.set(false)),
    ),
    { initialValue: [] as Service[] },
  );

  protected edit(s: Service | null) {
    this.dialog
      .open(ServiceDialog, { data: s, width: '720px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((saved) => {
        if (saved) {
          this.notify.success('common.saved');
          this.reload.update((n) => n + 1);
        }
      });
  }
}
