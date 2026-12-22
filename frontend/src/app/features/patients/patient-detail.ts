import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { catchError, combineLatest, forkJoin, map, of, switchMap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { LookupsService } from '../../core/lookups.service';
import { BILLING_ROLES, CLINICAL_WRITE, Case, Invoice, Patient, Visit } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { AppDatePipe } from '../../shared/dates';
import { LocalNamePipe, MoneyPipe, QtyPipe } from '../../shared/money';
import { DeptNamePipe } from '../../shared/dept-name.pipe';
import { CaseDialog } from './case-dialog';
import { PatientDialog } from './patient-dialog';
import { VisitDialog } from './visit-dialog';
import { InvoiceDialog } from '../billing/invoice-dialog';

interface Data {
  patient: Patient | null;
  cases: Case[];
  visits: Visit[];
  invoices: Invoice[];
  notFound: boolean;
}

@Component({
  selector: 'app-patient-detail',
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatExpansionModule,
    MatTooltipModule,
    MatProgressBarModule,
    TranslatePipe,
    DeptNamePipe,
    AppDatePipe,
    LocalNamePipe,
    MoneyPipe,
    QtyPipe,
  ],
  templateUrl: './patient-detail.html',
  styleUrl: './patient-detail.scss',
})
export class PatientDetail {
  readonly id = input.required<string>();

  private api = inject(ApiService);
  private dialog = inject(MatDialog);
  private notify = inject(NotifyService);
  protected lookups = inject(LookupsService);
  protected canWrite = inject(AuthService).hasRole(...CLINICAL_WRITE);
  protected canBill = inject(AuthService).hasRole(...BILLING_ROLES);

  private reload = signal(0);

  protected data = toSignal(
    combineLatest([toObservable(this.id), toObservable(this.reload)]).pipe(
      switchMap(([id]) =>
        forkJoin({
          patient: this.api.patient(+id),
          cases: this.api.cases({ patient: id }),
          visits: this.api.visits({ patient: id, page_size: 200 }).pipe(map((p) => p.results)),
          invoices: this.canBill
            ? this.api.invoices({ patient: id, page_size: 200 }).pipe(map((p) => p.results))
            : of([] as Invoice[]),
        }).pipe(
          map((d): Data => ({ ...d, notFound: false })),
          catchError(() => of<Data>({ patient: null, cases: [], visits: [], invoices: [], notFound: true })),
        ),
      ),
    ),
  );

  protected patient = computed(() => this.data()?.patient ?? null);

  protected visitsByCase = computed(() => {
    const out = new Map<number, Visit[]>();
    for (const v of this.data()?.visits ?? []) {
      if (!out.has(v.case)) out.set(v.case, []);
      out.get(v.case)!.push(v);
    }
    return out;
  });

  protected invoiceByVisit = computed(() => new Map((this.data()?.invoices ?? []).map((i) => [i.visit, i])));
  protected balance = computed(() => (this.data()?.invoices ?? []).reduce((sum, i) => sum + Number(i.balance_iqd), 0));

  protected openBill(i: Invoice) {
    const ref = this.dialog.open(InvoiceDialog, { data: i.id, width: '760px', maxWidth: '95vw' });
    ref.afterClosed().subscribe(() => ref.componentInstance.changed && this.reload.update((n) => n + 1));
  }

  protected editPatient() {
    this.dialog
      .open(PatientDialog, { data: this.patient(), width: '720px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((saved) => this.afterSave(saved, 'common.saved'));
  }

  protected addCase() {
    this.dialog
      .open(CaseDialog, { data: { patientId: this.patient()!.id }, width: '640px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((saved) => this.afterSave(saved, 'cases.created'));
  }

  protected editCase(c: Case) {
    this.dialog
      .open(CaseDialog, { data: { patientId: this.patient()!.id, case: c }, width: '640px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((saved) => this.afterSave(saved, 'common.saved'));
  }

  protected addVisit(c: Case) {
    this.dialog
      .open(VisitDialog, { data: { case: c }, width: '720px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((saved) => this.afterSave(saved, 'visits.created'));
  }

  protected editVisit(c: Case, v: Visit) {
    this.dialog
      .open(VisitDialog, { data: { case: c, visit: v }, width: '720px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((saved) => this.afterSave(saved, 'common.saved'));
  }

  private afterSave(saved: unknown, key: string) {
    if (saved) {
      this.notify.success(key);
      this.reload.update((n) => n + 1);
    }
  }
}
