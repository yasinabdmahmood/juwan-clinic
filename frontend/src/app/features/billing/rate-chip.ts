import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiService } from '../../core/api.service';
import { NotifyService } from '../../core/notify.service';
import { MoneyPipe } from '../../shared/money';

/** Shows today's dollar rate; finance roles can change it in place. */
@Component({
  selector: 'app-rate-chip',
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, TranslatePipe, MoneyPipe],
  template: `
    @if (rate(); as r) {
      @if (!editing()) {
        <div class="rate">
          <mat-icon aria-hidden="true">currency_exchange</mat-icon>
          <span>{{ 'billing.rate' | translate }}: <strong dir="ltr">$1 = {{ r.iqd_per_usd | money }}</strong></span>
          @if (r.can_edit) {
            <button mat-button (click)="value = +r.iqd_per_usd; editing.set(true)">{{ 'common.edit' | translate }}</button>
          }
        </div>
      } @else {
        <form class="rate" (ngSubmit)="save()">
          <mat-form-field subscriptSizing="dynamic" class="rate-input">
            <mat-label>{{ 'billing.iqdPerUsd' | translate }}</mat-label>
            <input matInput type="number" min="1" name="rate" [(ngModel)]="value" required />
          </mat-form-field>
          <button mat-flat-button type="submit">{{ 'common.save' | translate }}</button>
          <button mat-button type="button" (click)="editing.set(false)">{{ 'common.cancel' | translate }}</button>
        </form>
      }
    }
  `,
  styles: `
    .rate { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .rate mat-icon { color: var(--mat-sys-primary); }
    .rate-input { width: 180px; }
  `,
})
export class RateChip {
  private api = inject(ApiService);
  private notify = inject(NotifyService);
  protected rate = signal<{ iqd_per_usd: string; can_edit: boolean } | null>(null);
  protected editing = signal(false);
  protected value = 0;

  constructor() {
    this.api.exchangeRate().subscribe((r) => this.rate.set(r));
  }

  save() {
    if (!(this.value > 0)) return;
    this.api.setExchangeRate(String(this.value)).subscribe({
      next: (r) => {
        this.rate.set(r);
        this.editing.set(false);
        this.notify.success('billing.rateSaved');
      },
      error: (e) => this.notify.error(e),
    });
  }
}
