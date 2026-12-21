import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ApiService } from '../../core/api.service';
import { Department } from '../../core/models';
import { errorText } from '../../core/notify.service';

@Component({
  selector: 'app-department-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSlideToggleModule,
    MatButtonModule,
    TranslatePipe,
  ],
  template: `
    <h2 mat-dialog-title>{{ (dept ? 'departments.edit' : 'departments.add') | translate }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-dialog-content>
        @if (error(); as err) {
          <p class="error" role="alert">{{ err }}</p>
        }
        <mat-form-field class="full-width">
          <mat-label>{{ 'departments.nameAr' | translate }}</mat-label>
          <input matInput formControlName="name_ar" required lang="ar" dir="rtl" />
          <mat-error>{{ 'validation.required' | translate }}</mat-error>
        </mat-form-field>
        <mat-form-field class="full-width">
          <mat-label>{{ 'departments.nameEn' | translate }}</mat-label>
          <input matInput formControlName="name_en" required lang="en" dir="ltr" />
          <mat-error>{{ 'validation.required' | translate }}</mat-error>
        </mat-form-field>
        <mat-slide-toggle formControlName="is_active">{{ 'users.active' | translate }}</mat-slide-toggle>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>{{ 'common.cancel' | translate }}</button>
        <button mat-flat-button type="submit" [disabled]="saving()">{{ 'common.save' | translate }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `.error { color: var(--mat-sys-error); }`,
})
export class DepartmentDialog {
  protected dept = inject<Department | undefined>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<DepartmentDialog>);
  private api = inject(ApiService);
  private t = inject(TranslateService);
  protected saving = signal(false);
  protected error = signal<string | null>(null);

  protected form = inject(NonNullableFormBuilder).group({
    name_ar: [this.dept?.name_ar ?? '', Validators.required],
    name_en: [this.dept?.name_en ?? '', Validators.required],
    is_active: [this.dept?.is_active ?? true],
  });

  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const v = this.form.getRawValue();
    const req = this.dept ? this.api.updateDepartment(this.dept.id, v) : this.api.createDepartment(v);
    req.subscribe({
      next: (d) => this.ref.close(d),
      error: (e) => {
        this.saving.set(false);
        this.error.set(errorText(e, this.t.instant('common.error')));
      },
    });
  }
}
