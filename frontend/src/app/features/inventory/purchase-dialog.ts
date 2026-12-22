import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ApiService } from '../../core/api.service';
import { CURRENCIES, Currency, Item } from '../../core/models';
import { errorText } from '../../core/notify.service';
import { toIsoDate } from '../../shared/dates';
import { LocalNamePipe, MoneyPipe, QtyPipe } from '../../shared/money';

/** Receive a delivery: adds stock and records the purchase as an expense. */
@Component({
  selector: 'app-purchase-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatButtonModule,
    TranslatePipe,
    LocalNamePipe,
    MoneyPipe,
    QtyPipe,
  ],
  template: `
    <h2 mat-dialog-title>{{ 'inventory.receiveTitle' | translate: { name: (item | localName) } }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-dialog-content>
        <p class="muted">
          {{ 'inventory.currentStock' | translate }}: {{ item.quantity | qty }} {{ 'units.' + item.unit | translate }}
        </p>
        @if (error(); as err) {
          <p class="error" role="alert">{{ err }}</p>
        }
        <div class="row g-2">
          <mat-form-field class="col-12 col-sm-4">
            <mat-label>{{ 'inventory.quantity' | translate }}</mat-label>
            <input matInput type="number" min="0.01" step="any" formControlName="quantity" required cdkFocusInitial />
            <span matTextSuffix>{{ 'units.' + item.unit | translate }}</span>
            <mat-error>{{ 'validation.required' | translate }}</mat-error>
          </mat-form-field>
          <mat-form-field class="col-7 col-sm-5">
            <mat-label>{{ 'inventory.unitCost' | translate }}</mat-label>
            <input matInput type="number" min="0" step="any" formControlName="unit_cost" required />
            <mat-error>{{ 'validation.required' | translate }}</mat-error>
          </mat-form-field>
          <mat-form-field class="col-5 col-sm-3">
            <mat-label>{{ 'currency.label' | translate }}</mat-label>
            <mat-select formControlName="currency">
              @for (c of currencies; track c) {
                <mat-option [value]="c">{{ 'currency.' + c | translate }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field class="col-12 col-sm-6">
            <mat-label>{{ 'inventory.receivedOn' | translate }}</mat-label>
            <input matInput [matDatepicker]="d" formControlName="date" required />
            <mat-datepicker-toggle matIconSuffix [for]="d" />
            <mat-datepicker #d />
          </mat-form-field>
          <mat-form-field class="col-12 col-sm-6">
            <mat-label>{{ 'inventory.expiry' | translate }}</mat-label>
            <input matInput [matDatepicker]="e" formControlName="expiry_date" />
            <mat-datepicker-toggle matIconSuffix [for]="e" />
            <mat-datepicker #e />
            <mat-hint>{{ 'inventory.expiryUpdateHint' | translate }}</mat-hint>
          </mat-form-field>
          <mat-form-field class="col-12">
            <mat-label>{{ 'inventory.supplier' | translate }}</mat-label>
            <input matInput formControlName="supplier" />
          </mat-form-field>
        </div>
        <p class="total" aria-live="polite">
          {{ 'inventory.total' | translate }}: <strong>{{ total() | money: currency() }}</strong>
          @if (currency() === 'USD') {
            <span class="muted">≈ {{ total() * rate() | money: 'IQD' }}</span>
          }
        </p>
        <p class="muted">{{ 'inventory.expenseNote' | translate }}</p>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>{{ 'common.cancel' | translate }}</button>
        <button mat-flat-button type="submit" [disabled]="saving()">{{ 'inventory.receive' | translate }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .error { color: var(--mat-sys-error); }
    .muted { color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-small); margin-inline-start: 8px; }
    p.muted { margin: 0 0 12px; }
    .total { font: var(--mat-sys-title-medium); margin: 8px 0; }
  `,
})
export class PurchaseDialog {
  protected item = inject<Item>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<PurchaseDialog>);
  private api = inject(ApiService);
  private t = inject(TranslateService);
  protected currencies = CURRENCIES;
  protected saving = signal(false);
  protected error = signal<string | null>(null);

  protected form = inject(NonNullableFormBuilder).group({
    quantity: [null as number | null, [Validators.required, Validators.min(0.01)]],
    unit_cost: [Number(this.item.cost_price) || (null as number | null), [Validators.required, Validators.min(0)]],
    currency: [this.item.cost_currency as Currency],
    date: [new Date(), Validators.required],
    expiry_date: [null as Date | null],
    supplier: [''],
  });

  private value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  protected currency = computed(() => this.value().currency ?? 'IQD');
  protected total = computed(() => (Number(this.value().quantity) || 0) * (Number(this.value().unit_cost) || 0));
  private rateRes = toSignal(this.api.exchangeRate());
  protected rate = computed(() => Number(this.rateRes()?.iqd_per_usd ?? 0));

  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.api
      .purchase(this.item.id, {
        quantity: String(v.quantity),
        unit_cost: String(v.unit_cost),
        currency: v.currency,
        date: toIsoDate(v.date)!,
        expiry_date: toIsoDate(v.expiry_date),
        supplier: v.supplier,
      })
      .subscribe({
        next: (r) => this.ref.close(r),
        error: (e) => {
          this.saving.set(false);
          this.error.set(errorText(e, this.t.instant('common.error')));
        },
      });
  }
}
