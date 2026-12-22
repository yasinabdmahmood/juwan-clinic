import { Component, DOCUMENT, OnDestroy, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { LookupsService } from '../../core/lookups.service';
import { Invoice } from '../../core/models';
import { AppDatePipe } from '../../shared/dates';
import { DeptNamePipe } from '../../shared/dept-name.pipe';
import { LocalNamePipe, MoneyPipe } from '../../shared/money';

type Format = 'a4' | 'a5' | 'thermal';

/** Printable receipt for a bill: A4, A5 or an 80 mm thermal roll. */
@Component({
  selector: 'app-receipt',
  imports: [MatButtonModule, MatButtonToggleModule, MatIconModule, TranslatePipe, AppDatePipe, DeptNamePipe, LocalNamePipe, MoneyPipe],
  templateUrl: './receipt.html',
  styleUrl: './receipt.scss',
})
export class Receipt implements OnDestroy {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private doc = inject(DOCUMENT);
  protected lookups = inject(LookupsService);
  protected printedBy = inject(AuthService).user();
  protected inv = signal<Invoice | null>(null);
  protected format = signal<Format>((this.route.snapshot.queryParamMap.get('format') as Format) || 'a4');
  protected now = new Date();
  protected lastPayment = computed(() => this.inv()?.payments[0] ?? null);
  private style = this.doc.createElement('style');

  constructor() {
    this.doc.head.appendChild(this.style);
    this.applyPageSize();
    this.api.invoice(+this.route.snapshot.paramMap.get('id')!).subscribe((i) => {
      this.inv.set(i);
      setTimeout(() => window.print(), 400);
    });
  }

  ngOnDestroy() {
    this.style.remove();
  }

  protected setFormat(f: Format) {
    this.format.set(f);
    this.router.navigate([], { queryParams: { format: f }, replaceUrl: true });
    this.applyPageSize();
  }

  protected print() {
    window.print();
  }

  protected close() {
    window.close();
  }

  /** @page can't be bound per component, so it is written into the document head. */
  private applyPageSize() {
    const size = { a4: 'A4', a5: 'A5', thermal: '80mm auto' }[this.format()];
    const margin = this.format() === 'thermal' ? '3mm' : '12mm';
    this.style.textContent = `@page { size: ${size}; margin: ${margin}; }`;
  }
}
