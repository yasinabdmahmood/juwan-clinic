import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { catchError, debounceTime, distinctUntilChanged, of, switchMap, tap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { LookupsService } from '../../core/lookups.service';
import { Page, Visit } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { AppDatePipe, toIsoDate } from '../../shared/dates';
import { DeptNamePipe } from '../../shared/dept-name.pipe';

const EMPTY: Page<Visit> = { count: 0, next: null, previous: null, results: [] };

@Component({
  selector: 'app-visit-list',
  imports: [
    FormsModule,
    RouterLink,
    MatTableModule,
    MatPaginatorModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatProgressBarModule,
    TranslatePipe,
    DeptNamePipe,
    AppDatePipe,
  ],
  templateUrl: './visit-list.html',
  styleUrl: '../patients/patients.scss',
})
export class VisitList {
  private api = inject(ApiService);
  private notify = inject(NotifyService);
  protected lookups = inject(LookupsService);

  protected columns = ['visit_date', 'patient', 'case', 'department', 'practitioner', 'notes'];

  protected search = signal('');
  protected department = signal<number | null>(null);
  protected practitioner = signal<number | null>(null);
  protected dateFrom = signal<Date | null>(null);
  protected dateTo = signal<Date | null>(null);
  protected pageIndex = signal(0);
  protected pageSize = signal(25);
  protected loading = signal(false);

  protected hasFilters = computed(
    () => !!(this.search() || this.department() || this.practitioner() || this.dateFrom() || this.dateTo()),
  );

  private query = computed(() => ({
    search: this.search(),
    department: this.department(),
    practitioner: this.practitioner(),
    date_from: toIsoDate(this.dateFrom()),
    date_to: toIsoDate(this.dateTo()),
    page: this.pageIndex() + 1,
    page_size: this.pageSize(),
  }));

  protected page = toSignal(
    toObservable(this.query).pipe(
      debounceTime(250),
      distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      tap(() => this.loading.set(true)),
      switchMap((q) =>
        this.api.visits(q).pipe(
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

  protected clearFilters() {
    this.search.set('');
    this.department.set(null);
    this.practitioner.set(null);
    this.dateFrom.set(null);
    this.dateTo.set(null);
    this.pageIndex.set(0);
  }

  protected onPage(e: PageEvent) {
    this.pageIndex.set(e.pageIndex);
    this.pageSize.set(e.pageSize);
  }
}
