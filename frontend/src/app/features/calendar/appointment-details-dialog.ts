import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { catchError, map, of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { LookupsService } from '../../core/lookups.service';
import { Appointment, AppointmentStatus, Case } from '../../core/models';
import { errorText } from '../../core/notify.service';
import { AppDatePipe } from '../../shared/dates';
import { DeptNamePipe } from '../../shared/dept-name.pipe';

/** Closes with 'edit' (open the edit form), 'changed' (reload), or nothing. */
@Component({
  selector: 'app-appointment-details-dialog',
  imports: [
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatIconModule,
    TranslatePipe,
    DeptNamePipe,
    AppDatePipe,
  ],
  templateUrl: './appointment-details-dialog.html',
  styleUrl: './appointment-details-dialog.scss',
})
export class AppointmentDetailsDialog {
  protected a = inject<Appointment>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<AppointmentDetailsDialog>);
  private api = inject(ApiService);
  private t = inject(TranslateService);
  private router = inject(Router);
  protected lookups = inject(LookupsService);

  protected busy = signal(false);
  protected error = signal<string | null>(null);
  protected checkingIn = signal(false);

  // Check-in choices: use an open case, or start a new one.
  protected caseMode = signal<'existing' | 'new'>(this.a.case ? 'existing' : 'new');
  protected caseId = signal<number | null>(this.a.case);
  protected newCaseTitle = signal('');

  protected openCases = toSignal(
    this.api.cases({ patient: this.a.patient, department: this.a.department, status: 'open' }).pipe(
      map((cs) => {
        if (!this.a.case && cs.length) {
          this.caseMode.set('existing');
          this.caseId.set(cs[0].id);
        }
        return cs;
      }),
      catchError(() => of([] as Case[])),
    ),
    { initialValue: [] as Case[] },
  );

  protected setStatus(status: AppointmentStatus) {
    this.run(this.api.updateAppointment(this.a.id, { status }));
  }

  protected confirmCheckIn() {
    const body =
      this.a.case || this.caseMode() === 'existing'
        ? { case: this.a.case ?? this.caseId() }
        : { new_case_title: this.newCaseTitle() };
    this.run(this.api.checkIn(this.a.id, body));
  }

  protected openPatient() {
    this.ref.close();
    this.router.navigate(['/patients', this.a.patient]);
  }

  private run(req: ReturnType<ApiService['updateAppointment']>) {
    this.busy.set(true);
    this.error.set(null);
    req.subscribe({
      next: () => this.ref.close('changed'),
      error: (e) => {
        this.busy.set(false);
        this.error.set(errorText(e, this.t.instant('common.error')));
      },
    });
  }
}
