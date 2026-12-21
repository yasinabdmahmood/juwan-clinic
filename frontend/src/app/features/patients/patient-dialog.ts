import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ApiService } from '../../core/api.service';
import { Gender, Patient } from '../../core/models';
import { errorText } from '../../core/notify.service';
import { toIsoDate } from '../../shared/dates';

@Component({
  selector: 'app-patient-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatDatepickerModule,
    MatButtonToggleModule,
    MatButtonModule,
    TranslatePipe,
  ],
  template: `
    <h2 mat-dialog-title>{{ (isEdit ? 'patients.edit' : 'patients.add') | translate }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-dialog-content>
        @if (error(); as err) {
          <p class="error" role="alert">{{ err }}</p>
        }
        <div class="row g-2">
          <mat-form-field class="col-12 col-sm-8">
            <mat-label>{{ 'patients.name' | translate }}</mat-label>
            <input matInput formControlName="full_name" required cdkFocusInitial autocomplete="off" />
            <mat-error>{{ 'validation.required' | translate }}</mat-error>
          </mat-form-field>
          <div class="col-12 col-sm-4 gender">
            <span class="gender-label" id="gender-label">{{ 'patients.gender' | translate }}</span>
            <mat-button-toggle-group formControlName="gender" aria-labelledby="gender-label">
              <mat-button-toggle value="F">{{ 'gender.F' | translate }}</mat-button-toggle>
              <mat-button-toggle value="M">{{ 'gender.M' | translate }}</mat-button-toggle>
            </mat-button-toggle-group>
          </div>
          <mat-form-field class="col-12 col-sm-6">
            <mat-label>{{ 'patients.phone' | translate }}</mat-label>
            <input matInput formControlName="phone" type="tel" dir="ltr" autocomplete="off" />
          </mat-form-field>
          <mat-form-field class="col-12 col-sm-6">
            <mat-label>{{ 'patients.birthDate' | translate }}</mat-label>
            <input matInput [matDatepicker]="dob" formControlName="birth_date" [max]="today" />
            <mat-datepicker-toggle matIconSuffix [for]="dob" />
            <mat-datepicker #dob startView="multi-year" />
          </mat-form-field>
          <mat-form-field class="col-12">
            <mat-label>{{ 'patients.address' | translate }}</mat-label>
            <input matInput formControlName="address" />
          </mat-form-field>
          <mat-form-field class="col-12">
            <mat-label>{{ 'patients.allergies' | translate }}</mat-label>
            <textarea matInput formControlName="allergies" rows="2"></textarea>
            <mat-hint>{{ 'patients.allergiesHint' | translate }}</mat-hint>
          </mat-form-field>
          <mat-form-field class="col-12">
            <mat-label>{{ 'patients.medicalHistory' | translate }}</mat-label>
            <textarea matInput formControlName="medical_history" rows="3"></textarea>
          </mat-form-field>
          <mat-form-field class="col-12">
            <mat-label>{{ 'patients.notes' | translate }}</mat-label>
            <textarea matInput formControlName="notes" rows="2"></textarea>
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
    .gender { display: flex; flex-direction: column; gap: 4px; margin-block-end: 16px; }
    .gender-label { font: var(--mat-sys-body-small); color: var(--mat-sys-on-surface-variant); }
  `,
})
export class PatientDialog {
  /** null = new patient; an object without id = new patient with prefilled fields. */
  protected patient = inject<Partial<Patient> | null>(MAT_DIALOG_DATA);
  protected isEdit = !!this.patient?.id;
  private ref = inject(MatDialogRef<PatientDialog>);
  private api = inject(ApiService);
  private t = inject(TranslateService);
  protected saving = signal(false);
  protected error = signal<string | null>(null);
  protected today = new Date();

  protected form = inject(NonNullableFormBuilder).group({
    full_name: [this.patient?.full_name ?? '', Validators.required],
    gender: [this.patient?.gender ?? ('F' as Gender)],
    phone: [this.patient?.phone ?? ''],
    birth_date: [this.patient?.birth_date ? new Date(this.patient.birth_date + 'T00:00') : (null as Date | null)],
    address: [this.patient?.address ?? ''],
    allergies: [this.patient?.allergies ?? ''],
    medical_history: [this.patient?.medical_history ?? ''],
    notes: [this.patient?.notes ?? ''],
  });

  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const v = this.form.getRawValue();
    const body: Partial<Patient> = { ...v, birth_date: toIsoDate(v.birth_date) };
    const req = this.isEdit ? this.api.updatePatient(this.patient!.id!, body) : this.api.createPatient(body);
    req.subscribe({
      next: (p) => this.ref.close(p),
      error: (e) => {
        this.saving.set(false);
        this.error.set(errorText(e, this.t.instant('common.error')));
      },
    });
  }
}
