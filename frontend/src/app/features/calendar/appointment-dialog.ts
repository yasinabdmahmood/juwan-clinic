import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { catchError, combineLatest, debounceTime, map, of, startWith, switchMap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { LookupsService } from '../../core/lookups.service';
import { Appointment, Case, PatientRow } from '../../core/models';
import { errorText } from '../../core/notify.service';
import { timeOf, toIsoDateTime } from '../../shared/dates';
import { DeptNamePipe } from '../../shared/dept-name.pipe';
import { PatientDialog } from '../patients/patient-dialog';

export interface AppointmentDialogData {
  appointment?: Appointment;
  start?: Date;
  minutes?: number;
  practitioner?: number | null;
  department?: number | null;
}

type PatientPick = Pick<PatientRow, 'id' | 'full_name' | 'file_number' | 'phone'>;

@Component({
  selector: 'app-appointment-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatAutocompleteModule,
    MatButtonModule,
    MatIconModule,
    TranslatePipe,
    DeptNamePipe,
  ],
  templateUrl: './appointment-dialog.html',
  styles: `
    .error { color: var(--mat-sys-error); }
    .opt-sub { color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-small); margin-inline-start: 8px; }
    .new-patient { margin-block-end: 12px; }
  `,
})
export class AppointmentDialog {
  protected data = inject<AppointmentDialogData>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<AppointmentDialog>);
  private api = inject(ApiService);
  private t = inject(TranslateService);
  private dialog = inject(MatDialog);
  private me = inject(AuthService).user();
  protected lookups = inject(LookupsService);
  protected saving = signal(false);
  protected error = signal<string | null>(null);
  protected durations = [15, 30, 45, 60, 90, 120];

  private a = this.data.appointment;
  private start = this.a ? new Date(this.a.start) : (this.data.start ?? this.nextQuarterHour());
  private minutes = this.a
    ? Math.round((new Date(this.a.end).getTime() - new Date(this.a.start).getTime()) / 60000)
    : (this.data.minutes ?? 30);

  // The patient box holds either the typed search text or the chosen patient.
  protected patientCtrl = new FormControl<PatientPick | string | null>(
    this.a ? { id: this.a.patient, full_name: this.a.patient_name, file_number: this.a.patient_file_number, phone: '' } : null,
    Validators.required,
  );

  protected form = inject(NonNullableFormBuilder).group({
    department: [this.a?.department ?? this.data.department ?? this.defaultDepartment(), Validators.required],
    practitioner: [this.a?.practitioner ?? this.data.practitioner ?? this.defaultPractitioner(), Validators.required],
    case: [this.a?.case ?? (null as number | null)],
    date: [this.start, Validators.required],
    time: [timeOf(this.start.toISOString()), Validators.required],
    minutes: [this.durations.includes(this.minutes) ? this.minutes : 30, Validators.required],
    notes: [this.a?.notes ?? ''],
  });

  protected patientOptions = toSignal(
    this.patientCtrl.valueChanges.pipe(
      startWith(''),
      debounceTime(250),
      switchMap((v) =>
        typeof v === 'string' && v.trim().length > 0
          ? this.api.patients({ search: v, page_size: 8 }).pipe(
              map((p) => p.results),
              catchError(() => of([] as PatientRow[])),
            )
          : of([] as PatientRow[]),
      ),
    ),
    { initialValue: [] as PatientRow[] },
  );

  private patientValue = toSignal(this.patientCtrl.valueChanges, { initialValue: this.patientCtrl.value });
  private deptValue = toSignal(this.form.controls.department.valueChanges, {
    initialValue: this.form.controls.department.value,
  });

  protected practitioners = computed(() =>
    this.lookups.practitioners().filter((p) => !this.deptValue() || p.department_ids.includes(this.deptValue()!)),
  );

  /** Open cases of the chosen patient in the chosen department. */
  protected cases = toSignal(
    combineLatest([toObservable(this.patientValue), toObservable(this.deptValue)]).pipe(
      switchMap(([p, d]) =>
        p && typeof p === 'object' && d
          ? this.api.cases({ patient: p.id, department: d }).pipe(
              map((cs) => cs.filter((c) => c.status === 'open' || c.id === this.a?.case)),
              catchError(() => of([] as Case[])),
            )
          : of([] as Case[]),
      ),
    ),
    { initialValue: [] as Case[] },
  );

  protected displayPatient = (p: PatientPick | string | null) =>
    p && typeof p === 'object' ? `${p.full_name} (${p.file_number})` : (p ?? '');

  protected registerPatient() {
    const typed = typeof this.patientCtrl.value === 'string' ? this.patientCtrl.value : '';
    this.dialog
      .open(PatientDialog, { data: typed ? { full_name: typed } : null, width: '720px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((p) => p && this.patientCtrl.setValue(p));
  }

  save() {
    const patient = this.patientCtrl.value;
    if (this.form.invalid || !patient || typeof patient !== 'object') {
      this.form.markAllAsTouched();
      this.patientCtrl.markAsTouched();
      if (patient && typeof patient !== 'object') this.patientCtrl.setErrors({ pick: true });
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    const f = this.form.getRawValue();
    const start = new Date(toIsoDateTime(f.date, f.time));
    const end = new Date(start.getTime() + f.minutes * 60000);
    const body: Partial<Appointment> = {
      patient: patient.id,
      department: f.department!,
      practitioner: f.practitioner!,
      case: f.case,
      start: start.toISOString(),
      end: end.toISOString(),
      notes: f.notes,
    };
    const req = this.a ? this.api.updateAppointment(this.a.id, body) : this.api.createAppointment(body);
    req.subscribe({
      next: (r) => this.ref.close(r),
      error: (e) => {
        this.saving.set(false);
        this.error.set(errorText(e, this.t.instant('common.error')));
      },
    });
  }

  private nextQuarterHour(): Date {
    const d = new Date();
    d.setMinutes(Math.ceil((d.getMinutes() + 1) / 15) * 15, 0, 0);
    return d;
  }

  private defaultDepartment(): number | null {
    const mine = this.me?.departments ?? [];
    return !this.me?.sees_all_departments && mine.length === 1 ? mine[0].id : null;
  }

  private defaultPractitioner(): number | null {
    return this.me?.role === 'doctor' ? this.me.id : null;
  }
}
