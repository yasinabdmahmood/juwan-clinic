import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { LookupsService } from '../../core/lookups.service';
import { CURRENCIES, Currency, Item } from '../../core/models';
import { errorText } from '../../core/notify.service';
import { toIsoDate } from '../../shared/dates';
import { DeptNamePipe } from '../../shared/dept-name.pipe';

@Component({
  selector: 'app-item-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatSlideToggleModule,
    MatButtonModule,
    TranslatePipe,
    DeptNamePipe,
  ],
  template: `
    <h2 mat-dialog-title>{{ (item ? 'inventory.edit' : 'inventory.add') | translate }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-dialog-content>
        @if (error(); as err) {
          <p class="error" role="alert">{{ err }}</p>
        }
        <div class="row g-2">
          <mat-form-field class="col-12 col-sm-6">
            <mat-label>{{ 'departments.nameAr' | translate }}</mat-label>
            <input matInput formControlName="name_ar" required lang="ar" dir="rtl" cdkFocusInitial />
            <mat-error>{{ 'validation.required' | translate }}</mat-error>
          </mat-form-field>
          <mat-form-field class="col-12 col-sm-6">
            <mat-label>{{ 'departments.nameEn' | translate }}</mat-label>
            <input matInput formControlName="name_en" required lang="en" dir="ltr" />
            <mat-error>{{ 'validation.required' | translate }}</mat-error>
          </mat-form-field>
          <mat-form-field class="col-6 col-sm-4">
            <mat-label>{{ 'inventory.unit' | translate }}</mat-label>
            <mat-select formControlName="unit">
              @for (u of units(); track u.value) {
                <mat-option [value]="u.value">{{ 'units.' + u.value | translate }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field class="col-6 col-sm-4">
            <mat-label>{{ 'inventory.lowLevel' | translate }}</mat-label>
            <input matInput type="number" min="0" formControlName="low_stock_level" />
            <mat-hint>{{ 'inventory.lowLevelHint' | translate }}</mat-hint>
          </mat-form-field>
          <mat-form-field class="col-12 col-sm-4">
            <mat-label>{{ 'inventory.expiry' | translate }}</mat-label>
            <input matInput [matDatepicker]="exp" formControlName="expiry_date" />
            <mat-datepicker-toggle matIconSuffix [for]="exp" />
            <mat-datepicker #exp />
          </mat-form-field>
          <mat-form-field class="col-12">
            <mat-label>{{ 'patients.department' | translate }}</mat-label>
            <mat-select formControlName="department">
              @if (canShare) {
                <mat-option [value]="null">{{ 'inventory.shared' | translate }}</mat-option>
              }
              @for (d of lookups.departments(); track d.id) {
                <mat-option [value]="d.id">{{ d | deptName }}</mat-option>
              }
            </mat-select>
            <mat-hint>{{ 'inventory.departmentHint' | translate }}</mat-hint>
          </mat-form-field>

          @if (!item) {
            <h3 class="col-12 section">{{ 'inventory.openingStock' | translate }}</h3>
            <mat-form-field class="col-12 col-sm-4">
              <mat-label>{{ 'inventory.quantity' | translate }}</mat-label>
              <input matInput type="number" min="0" formControlName="opening_quantity" />
            </mat-form-field>
            <mat-form-field class="col-7 col-sm-5">
              <mat-label>{{ 'inventory.unitCost' | translate }}</mat-label>
              <input matInput type="number" min="0" formControlName="opening_unit_cost" />
            </mat-form-field>
            <mat-form-field class="col-5 col-sm-3">
              <mat-label>{{ 'currency.label' | translate }}</mat-label>
              <mat-select formControlName="opening_currency">
                @for (c of currencies; track c) {
                  <mat-option [value]="c">{{ 'currency.' + c | translate }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <p class="col-12 hint">{{ 'inventory.openingHint' | translate }}</p>
          } @else {
            <div class="col-12">
              <mat-slide-toggle formControlName="is_active">{{ 'inventory.inUse' | translate }}</mat-slide-toggle>
            </div>
          }
        </div>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>{{ 'common.cancel' | translate }}</button>
        <button mat-flat-button type="submit" [disabled]="saving()">{{ 'common.save' | translate }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .error { color: var(--mat-sys-error); }
    .section { font: var(--mat-sys-title-small); margin: 8px 0 0; }
    .hint { color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-small); margin: 0; }
  `,
})
export class ItemDialog {
  protected item = inject<Item | null>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<ItemDialog>);
  private api = inject(ApiService);
  private t = inject(TranslateService);
  private me = inject(AuthService).user();
  protected lookups = inject(LookupsService);
  protected currencies = CURRENCIES;
  protected units = toSignal(this.api.units(), { initialValue: [] });
  protected saving = signal(false);
  protected error = signal<string | null>(null);
  // Only clinic-wide roles may create shared (no department) items.
  protected canShare = !!this.me?.sees_all_departments;

  protected form = inject(NonNullableFormBuilder).group({
    name_ar: [this.item?.name_ar ?? '', Validators.required],
    name_en: [this.item?.name_en ?? '', Validators.required],
    unit: [this.item?.unit ?? 'piece'],
    low_stock_level: [this.item ? Number(this.item.low_stock_level) : 5],
    expiry_date: [this.item?.expiry_date ? new Date(this.item.expiry_date + 'T00:00') : (null as Date | null)],
    department: [this.item?.department ?? (this.canShare ? null : (this.me?.departments[0]?.id ?? null))],
    is_active: [this.item?.is_active ?? true],
    opening_quantity: [0],
    opening_unit_cost: [0],
    opening_currency: ['IQD' as Currency],
  });

  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const v = this.form.getRawValue();
    const base = {
      name_ar: v.name_ar,
      name_en: v.name_en,
      unit: v.unit,
      low_stock_level: String(v.low_stock_level || 0),
      expiry_date: toIsoDate(v.expiry_date),
      department: v.department,
    };
    const req = this.item
      ? this.api.updateItem(this.item.id, { ...base, is_active: v.is_active })
      : this.api.createItem({
          ...base,
          opening_quantity: String(v.opening_quantity || 0),
          opening_unit_cost: String(v.opening_unit_cost || 0),
          opening_currency: v.opening_currency,
        });
    req.subscribe({
      next: (r) => this.ref.close(r),
      error: (e) => {
        this.saving.set(false);
        this.error.set(errorText(e, this.t.instant('common.error')));
      },
    });
  }
}
