import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { TranslatePipe } from '@ngx-translate/core';
import { catchError, combineLatest, debounceTime, distinctUntilChanged, of, switchMap, tap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { LookupsService } from '../../core/lookups.service';
import { INVENTORY_MANAGERS, InventoryAlerts, Item, Page } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { AppDatePipe } from '../../shared/dates';
import { DeptNamePipe } from '../../shared/dept-name.pipe';
import { LocalNamePipe, MoneyPipe, QtyPipe } from '../../shared/money';
import { AdjustDialog } from './adjust-dialog';
import { ItemDialog } from './item-dialog';
import { MovementsDialog } from './movements-dialog';
import { PurchaseDialog } from './purchase-dialog';

const EMPTY: Page<Item> = { count: 0, next: null, previous: null, results: [] };
const DAY = 86_400_000;

@Component({
  selector: 'app-inventory',
  imports: [
    FormsModule,
    MatTableModule,
    MatPaginatorModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatChipsModule,
    MatMenuModule,
    MatProgressBarModule,
    TranslatePipe,
    DeptNamePipe,
    AppDatePipe,
    MoneyPipe,
    QtyPipe,
    LocalNamePipe,
  ],
  templateUrl: './inventory.html',
  styleUrl: './inventory.scss',
})
export class Inventory {
  private api = inject(ApiService);
  private dialog = inject(MatDialog);
  private notify = inject(NotifyService);
  protected lookups = inject(LookupsService);
  protected canManage = inject(AuthService).hasRole(...INVENTORY_MANAGERS);

  protected columns = ['name', 'department', 'quantity', 'expiry', 'cost', 'actions'];

  protected search = signal('');
  protected department = signal<number | null>(null);
  protected show = signal<'all' | 'low' | 'expiring' | 'inactive'>('all');
  protected pageIndex = signal(0);
  protected pageSize = signal(25);
  protected loading = signal(false);
  private reload = signal(0);

  protected alerts = toSignal(
    toObservable(this.reload).pipe(switchMap(() => this.api.inventoryAlerts().pipe(catchError(() => of(null))))),
    { initialValue: null as InventoryAlerts | null },
  );

  private query = computed(() => ({
    search: this.search(),
    department: this.department(),
    is_active: this.show() === 'inactive' ? false : true,
    low: this.show() === 'low' ? 1 : null,
    expiring: this.show() === 'expiring' ? 1 : null,
    page: this.pageIndex() + 1,
    page_size: this.pageSize(),
  }));

  protected page = toSignal(
    combineLatest([toObservable(this.query), toObservable(this.reload)]).pipe(
      debounceTime(250),
      distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      tap(() => this.loading.set(true)),
      switchMap(([q]) =>
        this.api.items(q).pipe(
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

  /** 'expired' | 'soon' | null, for colouring the expiry date. */
  protected expiryState(i: Item): 'expired' | 'soon' | null {
    if (!i.expiry_date) return null;
    const days = (new Date(i.expiry_date + 'T00:00').getTime() - Date.now()) / DAY;
    return days < 0 ? 'expired' : days <= 60 ? 'soon' : null;
  }

  protected addItem() {
    this.open(ItemDialog, null, 'inventory.itemCreated', '640px');
  }

  protected editItem(i: Item) {
    this.open(ItemDialog, i, 'common.saved', '640px');
  }

  protected receive(i: Item) {
    this.open(PurchaseDialog, i, 'inventory.received', '560px');
  }

  protected adjust(i: Item) {
    this.open(AdjustDialog, i, 'inventory.adjusted', '480px');
  }

  protected history(i: Item) {
    this.dialog.open(MovementsDialog, { data: i, width: '760px', maxWidth: '95vw' });
  }

  private open(component: any, data: unknown, successKey: string, width: string) {
    this.dialog
      .open(component, { data, width, maxWidth: '95vw' })
      .afterClosed()
      .subscribe((saved) => {
        if (saved) {
          this.notify.success(successKey);
          this.reload.update((n) => n + 1);
        }
      });
  }
}
