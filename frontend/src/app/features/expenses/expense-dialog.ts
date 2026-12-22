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
import { LookupsService } from '../../core/lookups.service';
import { CURRENCIES, Currency, Expense, ExpenseCategory } from '../../core/models';
import { errorText } from '../../core/notify.service';
import { toIsoDate } from '../../shared/dates';
import { DeptNamePipe } from '../../shared/dept-name.pipe';
import { LocalNamePipe } from '../../shared/money';

@Component({
  selector: 'app-expense-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatButtonModule,
    TranslatePipe,
    DeptNamePipe,
    LocalNamePipe,
  ],
  template: `
    <h2 mat-dialog-title>{{ (e ? 'expenses.edit' : 'expenses.add') | translate }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-dialog-content>
        @if (error(); as err) {
          <p class="error" role="alert">{{ err }}</p>
        }
        <div class="row g-2">
          <mat-form-field class="col-12 col-sm-6">
            <mat-label>{{ 'expenses.date' | translate }}</mat-label>
            <input matInput [matDatepicker]="dp" formControlName="date" required />
            <mat-datepicker-toggle matIconSuffix [for]="dp" />
            <mat-datepicker #dp />
            <mat-error>{{ 'validation.required' | translate }}</mat-error>
          </mat-form-field>
          <mat-form-field class="col-12 col-sm-6">
            <mat-label>{{ 'expenses.category' | translate }}</mat-label>
            <mat-select formControlName="category" required>
              @for (c of categories(); track c.id) {
                <mat-option [value]="c.id">{{ c | localName }}</mat-option>
              }
            </mat-select>
            <mat-error>{{ 'validation.required' | translate }}</mat-error>
          </mat-form-field>
          <mat-form-field class="col-7 col-sm-6">
            <mat-label>{{ 'billing.amount' | translate }}</mat-label>
            <input matInput type="number" min="0.01" step="any" formControlName="amount" required cdkFocusInitial />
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
          <mat-form-field class="col-12">
            <mat-label>{{ 'patients.department' | translate }}</mat-label>
            <mat-select formControlName="department">
              <mat-option [value]="null">{{ 'expenses.wholeClinic' | translate }}</mat-option>
              @for (d of lookups.departments(); track d.id) {
                <mat-option [value]="d.id">{{ d | deptName }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field class="col-12">
            <mat-label>{{ 'expenses.description' | translate }}</mat-label>
            <input matInput formControlName="description" />
          </mat-form-field>
        </div>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>{{ 'common.cancel' | translate }}</button>
        <button mat-flat-button type="submit" [disabled]="saving()">{{ 'common.save' | translate }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `.error { color: var(--mat-sys-error); }`,
})
export class ExpenseDialog {
  protected e = inject<Expense | null>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<ExpenseDialog>);
  private api = inject(ApiService);
  private t = inject(TranslateService);
  protected lookups = inject(LookupsService);
  protected currencies = CURRENCIES;
  protected saving = signal(false);
  protected error = signal<string | null>(null);

  private allCategories = toSignal(this.api.expenseCategories(), { initialValue: [] as ExpenseCategory[] });
  // Stock purchases come from the inventory page, not from here.
  protected categories = computed(() =>
    this.allCategories().filter((c) => c.code !== 'purchases' && (c.is_active || c.id === this.e?.category)),
  );

  protected form = inject(NonNullableFormBuilder).group({
    date: [this.e ? new Date(this.e.date + 'T00:00') : new Date(), Validators.required],
    category: [this.e?.category ?? (null as number | null), Validators.required],
    amount: [this.e ? Number(this.e.amount) : (null as number | null), [Validators.required, Validators.min(0.01)]],
    currency: [this.e?.currency ?? ('IQD' as Currency)],
    department: [this.e?.department ?? (null as number | null)],
    description: [this.e?.description ?? ''],
  });

  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const v = this.form.getRawValue();
    const body: Partial<Expense> = {
      date: toIsoDate(v.date)!,
      category: v.category!,
      amount: String(v.amount),
      currency: v.currency,
      department: v.department,
      description: v.description,
    };
    const req = this.e ? this.api.updateExpense(this.e.id, body) : this.api.createExpense(body);
    req.subscribe({
      next: (r) => this.ref.close(r),
      error: (err) => {
        this.saving.set(false);
        this.error.set(errorText(err, this.t.instant('common.error')));
      },
    });
  }
}
