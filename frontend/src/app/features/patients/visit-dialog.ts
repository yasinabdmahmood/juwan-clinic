import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { map, startWith } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { LookupsService } from '../../core/lookups.service';
import { Case, Item, Service, Visit } from '../../core/models';
import { errorText } from '../../core/notify.service';
import { timeOf, toIsoDateTime } from '../../shared/dates';
import { LocalNamePipe, MoneyPipe, QtyPipe } from '../../shared/money';

export interface VisitDialogData {
  case: Case;
  visit?: Visit;
}

type ServiceRow = FormGroup<{ service: FormControl<number | null>; quantity: FormControl<number> }>;
type ItemRow = FormGroup<{ item: FormControl<number | null>; quantity: FormControl<number> }>;

interface ItemOption {
  id: number;
  name_en: string;
  name_ar: string;
  unit: string;
  /** What this visit may use: stock now, plus what this visit already took. */
  available: number;
}

@Component({
  selector: 'app-visit-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatButtonModule,
    MatIconModule,
    TranslatePipe,
    LocalNamePipe,
    MoneyPipe,
    QtyPipe,
  ],
  template: `
    <h2 mat-dialog-title>{{ (data.visit ? 'visits.edit' : 'visits.add') | translate }}</h2>
    <p class="subtitle">{{ data.case.title }}</p>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-dialog-content>
        @if (error(); as err) {
          <p class="error" role="alert">
            <mat-icon aria-hidden="true">error</mat-icon>
            <span>{{ err }}</span>
          </p>
        }
        <div class="row g-2">
          <mat-form-field class="col-7 col-sm-4">
            <mat-label>{{ 'visits.date' | translate }}</mat-label>
            <input matInput [matDatepicker]="dp" formControlName="date" required />
            <mat-datepicker-toggle matIconSuffix [for]="dp" />
            <mat-datepicker #dp />
            <mat-error>{{ 'validation.required' | translate }}</mat-error>
          </mat-form-field>
          <mat-form-field class="col-5 col-sm-3">
            <mat-label>{{ 'visits.time' | translate }}</mat-label>
            <input matInput type="time" formControlName="time" required dir="ltr" />
          </mat-form-field>
          <mat-form-field class="col-12 col-sm-5">
            <mat-label>{{ 'patients.practitioner' | translate }}</mat-label>
            <mat-select formControlName="practitioner">
              <mat-option [value]="null">—</mat-option>
              @for (p of practitioners; track p.id) {
                <mat-option [value]="p.id">{{ p.name }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        </div>

        <!-- Services done -->
        <h3 class="section">
          <mat-icon aria-hidden="true">spa</mat-icon>
          {{ 'visits.servicesDone' | translate }}
        </h3>
        <div formArrayName="services">
          @for (row of serviceRows.controls; track row; let i = $index) {
            <div class="line" [formGroupName]="i">
              <mat-form-field class="grow" subscriptSizing="dynamic">
                <mat-label>{{ 'services.service' | translate }}</mat-label>
                <mat-select formControlName="service" required (selectionChange)="onServicePicked($event.value, i)">
                  @for (s of serviceOptions(); track s.id) {
                    <mat-option [value]="s.id">{{ s | localName }} · {{ s.price | money: s.currency }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
              <mat-form-field class="qty" subscriptSizing="dynamic">
                <mat-label>{{ 'visits.times' | translate }}</mat-label>
                <input matInput type="number" min="1" step="1" formControlName="quantity" />
              </mat-form-field>
              <button mat-icon-button type="button" (click)="serviceRows.removeAt(i)" [attr.aria-label]="'common.remove' | translate">
                <mat-icon>delete</mat-icon>
              </button>
            </div>
          }
        </div>
        <div class="add-row">
          <button mat-stroked-button type="button" (click)="addService()">
            <mat-icon>add</mat-icon>
            {{ 'visits.addService' | translate }}
          </button>
          @if (totals(); as t) {
            <span class="total" aria-live="polite">
              {{ 'visits.servicesTotal' | translate }}:
              @for (x of t; track x.currency; let last = $last) {
                <strong>{{ x.amount | money: x.currency }}</strong>@if (!last) { + }
              }
            </span>
          }
        </div>

        <!-- Items used -->
        <h3 class="section">
          <mat-icon aria-hidden="true">inventory_2</mat-icon>
          {{ 'visits.itemsUsed' | translate }}
        </h3>
        <p class="hint">{{ 'visits.itemsHint' | translate }}</p>
        <div formArrayName="items">
          @for (row of itemRows.controls; track row; let i = $index) {
            @let opt = option(row.controls.item.value);
            @let short = !!opt && row.controls.quantity.value > opt.available;
            <div class="line" [formGroupName]="i">
              <mat-form-field class="grow" subscriptSizing="dynamic">
                <mat-label>{{ 'inventory.item' | translate }}</mat-label>
                <mat-select formControlName="item" required>
                  @for (it of itemOptions(); track it.id) {
                    <mat-option [value]="it.id">{{ it | localName }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
              <mat-form-field class="qty" subscriptSizing="dynamic" [class.short]="short">
                <mat-label>{{ 'inventory.quantity' | translate }}</mat-label>
                <input matInput type="number" min="0.01" step="any" formControlName="quantity" [attr.aria-describedby]="'stock-' + i" />
                @if (opt) {
                  <span matTextSuffix>{{ 'units.' + opt.unit | translate }}</span>
                }
              </mat-form-field>
              <button mat-icon-button type="button" (click)="itemRows.removeAt(i)" [attr.aria-label]="'common.remove' | translate">
                <mat-icon>delete</mat-icon>
              </button>
            </div>
            @if (opt) {
              <div class="stock" [class.short]="short" [id]="'stock-' + i">
                @if (short) {
                  <mat-icon aria-hidden="true">warning</mat-icon>
                }
                {{ 'visits.inStock' | translate: { n: (opt.available | qty), unit: ('units.' + opt.unit | translate) } }}
              </div>
            }
          }
        </div>
        <button mat-stroked-button type="button" (click)="addItem()">
          <mat-icon>add</mat-icon>
          {{ 'visits.addItem' | translate }}
        </button>

        <mat-form-field class="full-width mt-3">
          <mat-label>{{ 'visits.notes' | translate }}</mat-label>
          <textarea matInput formControlName="notes" rows="3" cdkFocusInitial></textarea>
          <mat-hint>{{ 'visits.notesHint' | translate }}</mat-hint>
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>{{ 'common.cancel' | translate }}</button>
        <button mat-flat-button type="submit" [disabled]="saving()">{{ 'common.save' | translate }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .error {
      display: flex;
      gap: 8px;
      align-items: flex-start;
      padding: 12px;
      border-radius: 8px;
      background: var(--mat-sys-error-container);
      color: var(--mat-sys-on-error-container);
    }
    .subtitle { margin: -8px 24px 0; color: var(--mat-sys-on-surface-variant); }
    .section { display: flex; align-items: center; gap: 8px; font: var(--mat-sys-title-small); margin: 16px 0 8px; }
    .section mat-icon { color: var(--mat-sys-primary); }
    .hint { color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-small); margin: -4px 0 8px; }
    .line { display: flex; gap: 8px; align-items: center; margin-block-start: 8px; }
    .grow { flex: 1; min-width: 0; }
    .qty { width: 130px; }
    .add-row { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; margin-block-start: 8px; }
    .total { font: var(--mat-sys-body-large); }
    .stock { display: flex; align-items: center; gap: 4px; margin: 2px 4px 0; font: var(--mat-sys-body-small); color: var(--mat-sys-on-surface-variant); }
    .stock.short { color: var(--mat-sys-error); font-weight: 500; }
    .stock mat-icon { font-size: 16px; width: 16px; height: 16px; }
  `,
})
export class VisitDialog {
  protected data = inject<VisitDialogData>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<VisitDialog>);
  private api = inject(ApiService);
  private t = inject(TranslateService);
  private fb = inject(NonNullableFormBuilder);
  private me = inject(AuthService).user();
  protected saving = signal(false);
  protected error = signal<string | null>(null);

  protected practitioners = inject(LookupsService)
    .practitioners()
    .filter((p) => p.department_ids.includes(this.data.case.department));

  private v = this.data.visit;
  private now = new Date();
  protected serviceRows = this.fb.array<ServiceRow>([]);
  protected itemRows = this.fb.array<ItemRow>([]);
  protected form = this.fb.group({
    date: [this.v ? new Date(this.v.visit_date) : this.now, Validators.required],
    time: [this.v ? timeOf(this.v.visit_date) : timeOf(this.now.toISOString()), Validators.required],
    practitioner: [this.v?.practitioner ?? (this.me?.role === 'doctor' ? this.me.id : this.data.case.practitioner)],
    notes: [this.v?.notes ?? ''],
    services: this.serviceRows,
    items: this.itemRows,
  });

  private services = toSignal(this.api.services({ department: this.data.case.department, is_active: true }), {
    initialValue: [] as Service[],
  });
  private items = toSignal(
    this.api.items({ is_active: true, page_size: 200 }).pipe(map((p) => p.results)),
    { initialValue: [] as Item[] },
  );

  /** Active services of this department, plus any old one already on the visit. */
  protected serviceOptions = computed(() => {
    const list = [...this.services()];
    for (const s of this.v?.services_done ?? []) {
      if (!list.some((x) => x.id === s.service)) {
        list.push({ id: s.service, name_en: s.name_en, name_ar: s.name_ar, price: s.price, currency: s.currency } as Service);
      }
    }
    return list;
  });

  protected itemOptions = computed<ItemOption[]>(() => {
    const used = new Map((this.v?.items_used ?? []).map((r) => [r.item, Number(r.quantity)]));
    const dept = this.data.case.department;
    const opts: ItemOption[] = this.items()
      .filter((i) => i.department === null || i.department === dept)
      .map((i) => ({ ...i, available: Number(i.quantity) + (used.get(i.id) ?? 0) }));
    for (const r of this.v?.items_used ?? []) {
      if (!opts.some((o) => o.id === r.item)) opts.push({ id: r.item, name_en: r.name_en, name_ar: r.name_ar, unit: r.unit, available: Number(r.quantity) });
    }
    return opts;
  });

  private formValue = toSignal(this.form.valueChanges.pipe(startWith(null)));

  protected totals = computed(() => {
    this.formValue();
    const sums = new Map<string, number>();
    for (const r of this.serviceRows.getRawValue()) {
      const s = this.serviceOptions().find((x) => x.id === r.service);
      if (s) sums.set(s.currency, (sums.get(s.currency) ?? 0) + Number(s.price) * (r.quantity || 1));
    }
    return sums.size ? [...sums].map(([currency, amount]) => ({ currency, amount })) : null;
  });

  constructor() {
    for (const s of this.v?.services_done ?? []) this.addService(s.service, s.quantity);
    for (const r of this.v?.items_used ?? []) this.addItem(r.item, Number(r.quantity));
  }

  protected option(id: number | null): ItemOption | undefined {
    return this.itemOptions().find((o) => o.id === id);
  }

  protected addService(service: number | null = null, quantity = 1) {
    this.serviceRows.push(
      this.fb.group({ service: [service as number | null, Validators.required], quantity: [quantity, Validators.min(1)] }) as ServiceRow,
    );
  }

  protected addItem(item: number | null = null, quantity = 1) {
    this.itemRows.push(
      this.fb.group({ item: [item as number | null, Validators.required], quantity: [quantity, Validators.min(0.01)] }) as ItemRow,
    );
  }

  /** Picking a service fills in the items it normally uses; staff can still change them. */
  protected onServicePicked(id: number, index: number) {
    const service = this.services().find((s) => s.id === id);
    const times = this.serviceRows.at(index).controls.quantity.value || 1;
    for (const d of service?.default_items ?? []) {
      const qty = Number(d.quantity) * times;
      const existing = this.itemRows.controls.find((r) => r.controls.item.value === d.item);
      if (existing) existing.controls.quantity.setValue(existing.controls.quantity.value + qty);
      else this.addItem(d.item, qty);
    }
  }

  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    const f = this.form.getRawValue();
    const body: Partial<Visit> = {
      case: this.data.case.id,
      visit_date: toIsoDateTime(f.date, f.time),
      practitioner: f.practitioner,
      notes: f.notes,
      services: f.services.map((r) => ({ service: r.service!, quantity: r.quantity || 1 })),
      items: f.items.map((r) => ({ item: r.item!, quantity: String(r.quantity) })),
    };
    const req = this.v ? this.api.updateVisit(this.v.id, body) : this.api.createVisit(body);
    req.subscribe({
      next: (r) => this.ref.close(r),
      error: (e) => {
        this.saving.set(false);
        this.error.set(errorText(e, this.t.instant('common.error')));
      },
    });
  }
}
