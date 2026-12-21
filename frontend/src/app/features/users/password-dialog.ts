import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ApiService } from '../../core/api.service';
import { User } from '../../core/models';
import { errorText } from '../../core/notify.service';

@Component({
  selector: 'app-password-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule, TranslatePipe],
  template: `
    <h2 mat-dialog-title>{{ 'users.setPasswordFor' | translate: { name: user.username } }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-dialog-content>
        @if (error(); as err) {
          <p class="error" role="alert">{{ err }}</p>
        }
        <mat-form-field class="full-width">
          <mat-label>{{ 'users.newPassword' | translate }}</mat-label>
          <input matInput type="password" formControlName="password" required autocomplete="new-password" />
          <mat-hint>{{ 'users.passwordHint' | translate }}</mat-hint>
          <mat-error>{{ 'validation.required' | translate }}</mat-error>
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>{{ 'common.cancel' | translate }}</button>
        <button mat-flat-button type="submit" [disabled]="saving()">{{ 'common.save' | translate }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `.error { color: var(--mat-sys-error); }`,
})
export class PasswordDialog {
  protected user = inject<User>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<PasswordDialog>);
  private api = inject(ApiService);
  private t = inject(TranslateService);
  protected saving = signal(false);
  protected error = signal<string | null>(null);
  protected form = inject(NonNullableFormBuilder).group({ password: ['', Validators.required] });

  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.api.setUserPassword(this.user.id, this.form.getRawValue().password).subscribe({
      next: () => this.ref.close(true),
      error: (e) => {
        this.saving.set(false);
        this.error.set(errorText(e, this.t.instant('common.error')));
      },
    });
  }
}
