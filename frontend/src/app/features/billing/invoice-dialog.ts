import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { filter, switchMap, tap } from 'rxjs';
import { confirm } from '../../shared/confirm-dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { LookupsService } from '../../core/lookups.service';
import {
  CURRENCIES, Currency, DiscountKind, FINANCE_ROLES, Invoice, PAYMENT_METHODS, PaymentMethod, Payment,
} from '../../core/models';
import { errorText, NotifyService } from '../../core/notify.service';
import { AppDatePipe } from '../../shared/dates';
import { DeptNamePipe } from '../../shared/dept-name.pipe';
import { LocalNamePipe, MoneyPipe } from '../../shared/money';

/** The bill for one visit: services, discount, payments and receipts. */
@Component({
  selector: 'app-invoice-dialog',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    MatDialogModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatDividerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
    MatProgressBarModule,
    MatSelectModule,
    MatTooltipModule,
    TranslatePipe,
    AppDatePipe,
    DeptNamePipe,
    LocalNamePipe,
    MoneyPipe,
  ],
  templateUrl: './invoice-dialog.html',
  styleUrl: './invoice-dialog.scss',
})
export class InvoiceDialog {
  private id = inject<number>(MAT_DIALOG_DATA);
  private api = inject(ApiService);
  private t = inject(TranslateService);
  private notify = inject(NotifyService);
  private dialog = inject(MatDialog);
  protected lookups = inject(LookupsService);
  protected canRemovePayments = inject(AuthService).hasRole(...FINANCE_ROLES);
  protected currencies = CURRENCIES;
  protected methods = PAYMENT_METHODS;

  protected inv = signal<Invoice | null>(null);
  protected busy = signal(false);
  protected error = signal<string | null>(null);
  /** Set when anything changed, so the list behind can refresh. */
  changed = false;

  private rateRes = toSignal(this.api.exchangeRate());
  protected rate = computed(() => Number(this.rateRes()?.iqd_per_usd ?? 0));
  protected balanceUsd = computed(() => {
    const i = this.inv();
    return i && this.rate() ? Number(i.balance_iqd) / this.rate() : 0;
  });

  protected discountKind = signal<DiscountKind>('none');
  protected discountValue = signal<number | null>(null);

  protected payForm = inject(NonNullableFormBuilder).group({
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    currency: ['IQD' as Currency],
    method: ['cash' as PaymentMethod],
    note: [''],
  });

  constructor() {
    this.load();
  }

  private load() {
    this.api.invoice(this.id).subscribe({
      next: (i) => this.set(i),
      error: (e) => this.error.set(errorText(e, this.t.instant('common.error'))),
    });
  }

  private set(i: Invoice) {
    this.inv.set(i);
    this.discountKind.set(i.discount_kind);
    this.discountValue.set(i.discount_kind === 'none' ? null : Number(i.discount_value));
    this.payForm.reset({ amount: Number(i.balance_iqd) || null, currency: 'IQD', method: 'cash', note: '' });
  }

  /** Switching currency converts the suggested amount to the remaining balance in that currency. */
  protected onCurrency(c: Currency) {
    const i = this.inv();
    if (!i) return;
    const bal = Number(i.balance_iqd);
    this.payForm.controls.amount.setValue(c === 'USD' ? Math.floor((bal / this.rate()) * 100) / 100 : bal);
  }

  protected applyDiscount() {
    const i = this.inv();
    if (!i) return;
    this.run(this.api.setDiscount(i.id, this.discountKind(), String(this.discountValue() ?? 0)), 'billing.discountSaved');
  }

  protected pay() {
    const i = this.inv();
    if (!i || this.payForm.invalid) {
      this.payForm.markAllAsTouched();
      return;
    }
    const v = this.payForm.getRawValue();
    this.run(
      this.api.pay(i.id, { amount: String(v.amount), currency: v.currency, method: v.method, note: v.note }),
      'billing.paymentSaved',
    );
  }

  protected removePayment(p: Payment) {
    confirm(this.dialog, { title: 'billing.removePayment', message: 'billing.removePaymentMessage', params: { number: p.number } })
      .pipe(
        filter(Boolean),
        tap(() => this.busy.set(true)),
        switchMap(() => this.api.deletePayment(p.id)),
      )
      .subscribe({
      next: () => {
        this.changed = true;
        this.notify.success('billing.paymentRemoved');
        this.busy.set(false);
        this.load();
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(errorText(e, this.t.instant('common.error')));
      },
    });
  }

  protected print(format: 'a4' | 'a5' | 'thermal') {
    window.open(`/receipt/${this.id}?format=${format}`, '_blank', 'noopener');
  }

  private run(req: ReturnType<ApiService['pay']>, successKey: string) {
    this.busy.set(true);
    this.error.set(null);
    req.subscribe({
      next: (i) => {
        this.changed = true;
        this.busy.set(false);
        this.notify.success(successKey);
        this.set(i);
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(errorText(e, this.t.instant('common.error')));
      },
    });
  }
}
