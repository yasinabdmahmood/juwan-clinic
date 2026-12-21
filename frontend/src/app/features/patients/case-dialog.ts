import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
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
import { Case, CaseStatus } from '../../core/models';
import { errorText } from '../../core/notify.service';
import { toIsoDate } from '../../shared/dates';
import { DeptNamePipe } from '../../shared/dept-name.pipe';

export interface CaseDialogData {
  patientId: number;
  case?: Case;
}

@Component({
  selector: 'app-case-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatButtonModule,
    TranslatePipe,
    DeptNamePipe,
  ],
  template: `
    <h2 mat-dialog-title>{{ (data.case ? 'cases.edit' : 'cases.add') | translate }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-dialog-content>
        @if (error(); as err) {
          <p class="error" role="alert">{{ err }}</p>
        }
        <div class="row g-2">
          <mat-form-field class="col-12">
            <mat-label>{{ 'cases.title' | translate }}</mat-label>
            <input matInput formControlName="title" required cdkFocusInitial />
            <mat-hint>{{ 'cases.titleHint' | translate }}</mat-hint>
            <mat-error>{{ 'validation.required' | translate }}</mat-error>
          </mat-form-field>
          <mat-form-field class="col-12 col-sm-6">
            <mat-label>{{ 'patients.department' | translate }}</mat-label>
            <mat-select formControlName="department" required>
              @for (d of lookups.departments(); track d.id) {
                <mat-option [value]="d.id">{{ d | deptName }}</mat-option>
              }
            </mat-select>
            <mat-error>{{ 'validation.required' | translate }}</mat-error>
          </mat-form-field>
          <mat-form-field class="col-12 col-sm-6">
            <mat-label>{{ 'patients.practitioner' | translate }}</mat-label>
            <mat-select formControlName="practitioner">
              <mat-option [value]="null">—</mat-option>
              @for (p of practitioners(); track p.id) {
                <mat-option [value]="p.id">{{ p.name }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field class="col-12 col-sm-6">
            <mat-label>{{ 'cases.startedOn' | translate }}</mat-label>
            <input matInput [matDatepicker]="start" formControlName="started_on" required />
            <mat-datepicker-toggle matIconSuffix [for]="start" />
            <mat-datepicker #start />
            <mat-error>{{ 'validation.required' | translate }}</mat-error>
          </mat-form-field>
          <mat-form-field class="col-12 col-sm-6">
            <mat-label>{{ 'cases.status' | translate }}</mat-label>
            <mat-select formControlName="status">
              @for (s of statuses; track s) {
                <mat-option [value]="s">{{ 'caseStatus.' + s | translate }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field class="col-12">
            <mat-label>{{ 'cases.description' | translate }}</mat-label>
            <textarea matInput formControlName="description" rows="3"></textarea>
          </mat-form-field>
        </div>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>{{ 'common.cancel' | translate }}</button>
        <button mat-flat-button type="submit" [disabled]="saving()">{{ 'common.save' | translate }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `.error { color: var(--mat-sys-error); }`,
})
export class CaseDialog {
  protected data = inject<CaseDialogData>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<CaseDialog>);
  private api = inject(ApiService);
  private t = inject(TranslateService);
  private me = inject(AuthService).user();
  protected lookups = inject(LookupsService);
  protected statuses: CaseStatus[] = ['open', 'completed', 'cancelled'];
  protected saving = signal(false);
  protected error = signal<string | null>(null);

  private c = this.data.case;
  protected form = inject(NonNullableFormBuilder).group({
    title: [this.c?.title ?? '', Validators.required],
    department: [this.c?.department ?? this.defaultDepartment(), Validators.required],
    practitioner: [this.c?.practitioner ?? (this.me?.role === 'doctor' ? this.me.id : null)],
    started_on: [this.c ? new Date(this.c.started_on + 'T00:00') : new Date(), Validators.required],
    status: [this.c?.status ?? ('open' as CaseStatus)],
    description: [this.c?.description ?? ''],
  });

  private dept = toSignal(this.form.controls.department.valueChanges, {
    initialValue: this.form.controls.department.value,
  });
  /** Practitioners who work in the chosen department. */
  protected practitioners = computed(() =>
    this.lookups.practitioners().filter((p) => !this.dept() || p.department_ids.includes(this.dept()!)),
  );

  private defaultDepartment(): number | null {
    const mine = this.me?.departments ?? [];
    return this.me?.sees_all_departments || mine.length !== 1 ? null : mine[0].id;
  }

  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const v = this.form.getRawValue();
    const body: Partial<Case> = {
      ...v,
      department: v.department!,
      started_on: toIsoDate(v.started_on)!,
      patient: this.data.patientId,
    };
    const req = this.c ? this.api.updateCase(this.c.id, body) : this.api.createCase(body);
    req.subscribe({
      next: (c) => this.ref.close(c),
      error: (e) => {
        this.saving.set(false);
        this.error.set(errorText(e, this.t.instant('common.error')));
      },
    });
  }
}
