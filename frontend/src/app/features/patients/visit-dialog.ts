import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { LookupsService } from '../../core/lookups.service';
import { Case, Visit } from '../../core/models';
import { errorText } from '../../core/notify.service';
import { timeOf, toIsoDateTime } from '../../shared/dates';

export interface VisitDialogData {
  case: Case;
  visit?: Visit;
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
    TranslatePipe,
  ],
  template: `
    <h2 mat-dialog-title>{{ (data.visit ? 'visits.edit' : 'visits.add') | translate }}</h2>
    <p class="subtitle">{{ data.case.title }}</p>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-dialog-content>
        @if (error(); as err) {
          <p class="error" role="alert">{{ err }}</p>
        }
        <div class="row g-2">
          <mat-form-field class="col-7">
            <mat-label>{{ 'visits.date' | translate }}</mat-label>
            <input matInput [matDatepicker]="dp" formControlName="date" required />
            <mat-datepicker-toggle matIconSuffix [for]="dp" />
            <mat-datepicker #dp />
            <mat-error>{{ 'validation.required' | translate }}</mat-error>
          </mat-form-field>
          <mat-form-field class="col-5">
            <mat-label>{{ 'visits.time' | translate }}</mat-label>
            <input matInput type="time" formControlName="time" required dir="ltr" />
          </mat-form-field>
          <mat-form-field class="col-12">
            <mat-label>{{ 'patients.practitioner' | translate }}</mat-label>
            <mat-select formControlName="practitioner">
              <mat-option [value]="null">—</mat-option>
              @for (p of practitioners; track p.id) {
                <mat-option [value]="p.id">{{ p.name }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field class="col-12">
            <mat-label>{{ 'visits.notes' | translate }}</mat-label>
            <textarea matInput formControlName="notes" rows="4" cdkFocusInitial></textarea>
            <mat-hint>{{ 'visits.notesHint' | translate }}</mat-hint>
          </mat-form-field>
        </div>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>{{ 'common.cancel' | translate }}</button>
        <button mat-flat-button type="submit" [disabled]="saving()">{{ 'common.save' | translate }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .error { color: var(--mat-sys-error); }
    .subtitle { margin: -8px 24px 0; color: var(--mat-sys-on-surface-variant); }
  `,
})
export class VisitDialog {
  protected data = inject<VisitDialogData>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<VisitDialog>);
  private api = inject(ApiService);
  private t = inject(TranslateService);
  private me = inject(AuthService).user();
  protected saving = signal(false);
  protected error = signal<string | null>(null);

  protected practitioners = inject(LookupsService)
    .practitioners()
    .filter((p) => p.department_ids.includes(this.data.case.department));

  private v = this.data.visit;
  private now = new Date();
  protected form = inject(NonNullableFormBuilder).group({
    date: [this.v ? new Date(this.v.visit_date) : this.now, Validators.required],
    time: [this.v ? timeOf(this.v.visit_date) : timeOf(this.now.toISOString()), Validators.required],
    practitioner: [
      this.v?.practitioner ?? (this.me?.role === 'doctor' ? this.me.id : this.data.case.practitioner),
    ],
    notes: [this.v?.notes ?? ''],
  });

  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const f = this.form.getRawValue();
    const body: Partial<Visit> = {
      case: this.data.case.id,
      visit_date: toIsoDateTime(f.date, f.time),
      practitioner: f.practitioner,
      notes: f.notes,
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
