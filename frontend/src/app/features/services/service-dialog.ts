import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormGroup, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { map } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { LookupsService } from '../../core/lookups.service';
import { CURRENCIES, Currency, Item, Service } from '../../core/models';
import { errorText } from '../../core/notify.service';
import { DeptNamePipe } from '../../shared/dept-name.pipe';
import { LocalNamePipe } from '../../shared/money';

type RowForm = FormGroup<{
  item: import('@angular/forms').FormControl<number | null>;
  quantity: import('@angular/forms').FormControl<number>;
}>;

@Component({
  selector: 'app-service-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatButtonModule,
    MatIconModule,
    TranslatePipe,
    DeptNamePipe,
    LocalNamePipe,
  ],
  template: `
    <h2 mat-dialog-title>{{ (service ? 'services.edit' : 'services.add') | translate }}</h2>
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
          <mat-form-field class="col-12 col-sm-6">
            <mat-label>{{ 'patients.department' | translate }}</mat-label>
            <mat-select formControlName="department" required>
              @for (d of lookups.departments(); track d.id) {
                <mat-option [value]="d.id">{{ d | deptName }}</mat-option>
              }
            </mat-select>
            <mat-error>{{ 'validation.required' | translate }}</mat-error>
          </mat-form-field>
          <mat-form-field class="col-12 col-sm-6">
            <mat-label>{{ 'services.duration' | translate }}</mat-label>
            <input matInput type="number" min="5" step="5" formControlName="duration_minutes" />
            <span matTextSuffix>{{ 'services.min' | translate }}</span>
          </mat-form-field>
          <mat-form-field class="col-7 col-sm-6">
            <mat-label>{{ 'services.price' | translate }}</mat-label>
            <input matInput type="number" min="0" step="any" formControlName="price" required />
            <mat-error>{{ 'validation.required' | translate }}</mat-error>
          </mat-form-field>
          <mat-form-field class="col-5 col-sm-6">
            <mat-label>{{ 'currency.label' | translate }}</mat-label>
            <mat-select formControlName="currency">
              @for (c of currencies; track c) {
                <mat-option [value]="c">{{ 'currency.' + c | translate }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        </div>

        <h3 class="section">{{ 'services.defaultItems' | translate }}</h3>
        <p class="hint">{{ 'services.defaultItemsHint' | translate }}</p>
        <div formArrayName="default_items">
          @for (row of rows.controls; track row; let i = $index) {
            <div class="item-row" [formGroupName]="i">
              <mat-form-field class="grow" subscriptSizing="dynamic">
                <mat-label>{{ 'inventory.item' | translate }}</mat-label>
                <mat-select formControlName="item" required>
                  @for (it of availableItems(); track it.id) {
                    <mat-option [value]="it.id">{{ it | localName }} ({{ 'units.' + it.unit | translate }})</mat-option>
                  }
                </mat-select>
              </mat-form-field>
              <mat-form-field class="qty" subscriptSizing="dynamic">
                <mat-label>{{ 'inventory.quantity' | translate }}</mat-label>
                <input matInput type="number" min="0.01" step="any" formControlName="quantity" />
              </mat-form-field>
              <button mat-icon-button type="button" (click)="rows.removeAt(i)" [attr.aria-label]="'common.remove' | translate">
                <mat-icon>delete</mat-icon>
              </button>
            </div>
          }
        </div>
        <button mat-stroked-button type="button" (click)="addRow()">
          <mat-icon>add</mat-icon>
          {{ 'services.addItem' | translate }}
        </button>

        @if (service) {
          <div class="mt-3">
            <mat-slide-toggle formControlName="is_active">{{ 'services.offered' | translate }}</mat-slide-toggle>
          </div>
        }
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
    .hint { color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-small); margin: 0 0 8px; }
    .item-row { display: flex; gap: 8px; align-items: center; margin-block-end: 8px; }
    .grow { flex: 1; min-width: 0; }
    .qty { width: 120px; }
  `,
})
export class ServiceDialog {
  protected service = inject<Service | null>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<ServiceDialog>);
  private api = inject(ApiService);
  private t = inject(TranslateService);
  private fb = inject(NonNullableFormBuilder);
  protected lookups = inject(LookupsService);
  protected currencies = CURRENCIES;
  protected saving = signal(false);
  protected error = signal<string | null>(null);

  protected rows = this.fb.array<RowForm>([]);
  protected form = this.fb.group({
    name_ar: [this.service?.name_ar ?? '', Validators.required],
    name_en: [this.service?.name_en ?? '', Validators.required],
    department: [this.service?.department ?? (null as number | null), Validators.required],
    duration_minutes: [this.service?.duration_minutes ?? 30],
    price: [this.service ? Number(this.service.price) : (null as number | null), [Validators.required, Validators.min(0)]],
    currency: [this.service?.currency ?? ('IQD' as Currency)],
    is_active: [this.service?.is_active ?? true],
    default_items: this.rows,
  });

  private allItems = toSignal(
    this.api.items({ is_active: true, page_size: 200 }).pipe(map((p) => p.results)),
    { initialValue: [] as Item[] },
  );
  private dept = toSignal(this.form.controls.department.valueChanges, { initialValue: this.form.controls.department.value });
  /** Items this department can use: its own plus shared ones. */
  protected availableItems = computed(() =>
    this.allItems().filter((i) => i.department === null || i.department === this.dept()),
  );

  constructor() {
    for (const r of this.service?.default_items ?? []) this.addRow(r.item, Number(r.quantity));
  }

  protected addRow(item: number | null = null, quantity = 1) {
    this.rows.push(this.fb.group({ item: [item as number | null, Validators.required], quantity: [quantity] }) as RowForm);
  }

  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const v = this.form.getRawValue();
    const body: Partial<Service> = {
      name_ar: v.name_ar,
      name_en: v.name_en,
      department: v.department!,
      duration_minutes: v.duration_minutes,
      price: String(v.price),
      currency: v.currency,
      is_active: v.is_active,
      default_items: v.default_items.map((r) => ({ item: r.item!, quantity: String(r.quantity) })),
    };
    const req = this.service ? this.api.updateService(this.service.id, body) : this.api.createService(body);
    req.subscribe({
      next: (r) => this.ref.close(r),
      error: (e) => {
        this.saving.set(false);
        this.error.set(errorText(e, this.t.instant('common.error')));
      },
    });
  }
}
