import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ApiService } from '../../core/api.service';
import { Department, ROLES, Role, User } from '../../core/models';
import { errorText } from '../../core/notify.service';
import { DeptNamePipe } from '../../shared/dept-name.pipe';

export interface UserDialogData {
  user?: User;
  departments: Department[];
}

const LIMITED_ROLES: Role[] = ['doctor', 'inventory'];

@Component({
  selector: 'app-user-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatButtonModule,
    TranslatePipe,
    DeptNamePipe,
  ],
  template: `
    <h2 mat-dialog-title>{{ (data.user ? 'users.edit' : 'users.add') | translate }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-dialog-content>
        @if (error(); as err) {
          <p class="error" role="alert">{{ err }}</p>
        }
        <div class="row g-2">
          <mat-form-field class="col-12 col-sm-6">
            <mat-label>{{ 'users.firstName' | translate }}</mat-label>
            <input matInput formControlName="first_name" required cdkFocusInitial />
            <mat-error>{{ 'validation.required' | translate }}</mat-error>
          </mat-form-field>
          <mat-form-field class="col-12 col-sm-6">
            <mat-label>{{ 'users.lastName' | translate }}</mat-label>
            <input matInput formControlName="last_name" />
          </mat-form-field>
          <mat-form-field class="col-12 col-sm-6">
            <mat-label>{{ 'auth.username' | translate }}</mat-label>
            <input matInput formControlName="username" required autocomplete="off" dir="ltr" />
            <mat-error>{{ 'validation.required' | translate }}</mat-error>
          </mat-form-field>
          <mat-form-field class="col-12 col-sm-6">
            <mat-label>{{ 'users.phone' | translate }}</mat-label>
            <input matInput formControlName="phone" type="tel" dir="ltr" />
          </mat-form-field>
          @if (!data.user) {
            <mat-form-field class="col-12">
              <mat-label>{{ 'auth.password' | translate }}</mat-label>
              <input matInput formControlName="password" type="password" required autocomplete="new-password" />
              <mat-hint>{{ 'users.passwordHint' | translate }}</mat-hint>
              <mat-error>{{ 'validation.required' | translate }}</mat-error>
            </mat-form-field>
          }
          <mat-form-field class="col-12 col-sm-6">
            <mat-label>{{ 'users.role' | translate }}</mat-label>
            <mat-select formControlName="role" required>
              @for (r of roles; track r) {
                <mat-option [value]="r">{{ 'roles.' + r | translate }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field class="col-12 col-sm-6">
            <mat-label>{{ 'users.departments' | translate }}</mat-label>
            <mat-select formControlName="department_ids" multiple>
              @for (d of data.departments; track d.id) {
                <mat-option [value]="d.id">{{ d | deptName }}</mat-option>
              }
            </mat-select>
            <mat-hint>
              {{ (isLimited() ? 'users.deptHintLimited' : 'users.deptHintAll') | translate }}
            </mat-hint>
          </mat-form-field>
          @if (data.user) {
            <div class="col-12 pt-2">
              <mat-slide-toggle formControlName="is_active">{{ 'users.active' | translate }}</mat-slide-toggle>
            </div>
          }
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
export class UserDialog {
  protected data = inject<UserDialogData>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<UserDialog>);
  private api = inject(ApiService);
  private t = inject(TranslateService);

  protected roles = ROLES;
  protected saving = signal(false);
  protected error = signal<string | null>(null);

  protected form = inject(NonNullableFormBuilder).group({
    first_name: [this.data.user?.first_name ?? '', Validators.required],
    last_name: [this.data.user?.last_name ?? ''],
    username: [this.data.user?.username ?? '', Validators.required],
    phone: [this.data.user?.phone ?? ''],
    password: ['', this.data.user ? [] : [Validators.required]],
    role: [this.data.user?.role ?? ('receptionist' as Role), Validators.required],
    department_ids: [this.data.user?.department_ids ?? ([] as number[])],
    is_active: [this.data.user?.is_active ?? true],
  });

  private roleValue = toSignal(this.form.controls.role.valueChanges, { initialValue: this.form.controls.role.value });
  protected isLimited = computed(() => LIMITED_ROLES.includes(this.roleValue()));

  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    const value: Partial<User> = this.form.getRawValue();
    if (this.data.user) delete value.password;
    const req = this.data.user ? this.api.updateUser(this.data.user.id, value) : this.api.createUser(value);
    req.subscribe({
      next: (u) => this.ref.close(u),
      error: (e) => {
        this.saving.set(false);
        this.error.set(errorText(e, this.t.instant('common.error')));
      },
    });
  }
}
