import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { catchError, combineLatest, debounceTime, distinctUntilChanged, of, switchMap, tap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { LookupsService } from '../../core/lookups.service';
import { CLINICAL_WRITE, Page, PatientRow } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { AppDatePipe, toIsoDate } from '../../shared/dates';
import { DeptNamePipe } from '../../shared/dept-name.pipe';
import { PatientDialog } from './patient-dialog';

const EMPTY: Page<PatientRow> = { count: 0, next: null, previous: null, results: [] };

@Component({
  selector: 'app-patient-list',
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
  templateUrl: './patient-list.html',
  styleUrl: './patients.scss',
})
export class PatientList {
  private api = inject(ApiService);
  private dialog = inject(MatDialog);
  private notify = inject(NotifyService);
  private router = inject(Router);
  protected lookups = inject(LookupsService);
  protected canWrite = inject(AuthService).hasRole(...CLINICAL_WRITE);

  protected columns = ['file_number', 'full_name', 'phone', 'age', 'cases', 'last_visit'];

  protected search = signal('');
  protected department = signal<number | null>(null);
  protected practitioner = signal<number | null>(null);
  protected gender = signal('');
  protected visitFrom = signal<Date | null>(null);
  protected visitTo = signal<Date | null>(null);
  protected pageIndex = signal(0);
  protected pageSize = signal(25);
  protected loading = signal(false);

  protected hasFilters = computed(
    () =>
      !!(this.search() || this.department() || this.practitioner() || this.gender() || this.visitFrom() || this.visitTo()),
  );

  private query = computed(() => ({
    search: this.search(),
    department: this.department(),
    practitioner: this.practitioner(),
    gender: this.gender(),
    visit_from: toIsoDate(this.visitFrom()),
    visit_to: toIsoDate(this.visitTo()),
    page: this.pageIndex() + 1,
    page_size: this.pageSize(),
  }));

  protected page = toSignal(
    toObservable(this.query).pipe(
      debounceTime(250),
      distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      tap(() => this.loading.set(true)),
      switchMap((q) =>
        this.api.patients(q).pipe(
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

  /** Any filter change goes back to the first page. */
  protected set<T>(s: { set: (v: T) => void }, v: T) {
    s.set(v);
    this.pageIndex.set(0);
  }

  protected clearFilters() {
    this.search.set('');
    this.department.set(null);
    this.practitioner.set(null);
    this.gender.set('');
    this.visitFrom.set(null);
    this.visitTo.set(null);
    this.pageIndex.set(0);
  }

  protected onPage(e: PageEvent) {
    this.pageIndex.set(e.pageIndex);
    this.pageSize.set(e.pageSize);
  }

  protected addPatient() {
    this.dialog
      .open(PatientDialog, { data: null, width: '720px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((p) => {
        if (p) {
          this.notify.success('patients.created');
          this.router.navigate(['/patients', p.id]);
        }
      });
  }
}
