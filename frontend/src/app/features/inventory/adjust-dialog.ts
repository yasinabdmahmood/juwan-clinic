import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ApiService } from '../../core/api.service';
import { Item } from '../../core/models';
import { errorText } from '../../core/notify.service';
import { LocalNamePipe, QtyPipe } from '../../shared/money';

/** Correct the count after a stock-take. */
@Component({
  selector: 'app-adjust-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule, TranslatePipe, LocalNamePipe, QtyPipe],
  template: `
    <h2 mat-dialog-title>{{ 'inventory.adjustTitle' | translate: { name: (item | localName) } }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-dialog-content>
        <p class="muted">
          {{ 'inventory.systemCount' | translate }}: {{ item.quantity | qty }} {{ 'units.' + item.unit | translate }}
        </p>
        @if (error(); as err) {
          <p class="error" role="alert">{{ err }}</p>
        }
        <mat-form-field class="full-width">
          <mat-label>{{ 'inventory.actualCount' | translate }}</mat-label>
          <input matInput type="number" min="0" step="any" formControlName="new_quantity" required cdkFocusInitial />
          <span matTextSuffix>{{ 'units.' + item.unit | translate }}</span>
        </mat-form-field>
        <mat-form-field class="full-width">
          <mat-label>{{ 'inventory.reason' | translate }}</mat-label>
          <input matInput formControlName="note" required />
          <mat-hint>{{ 'inventory.reasonHint' | translate }}</mat-hint>
          <mat-error>{{ 'validation.required' | translate }}</mat-error>
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>{{ 'common.cancel' | translate }}</button>
        <button mat-flat-button type="submit" [disabled]="saving()">{{ 'common.save' | translate }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `.error { color: var(--mat-sys-error); } .muted { color: var(--mat-sys-on-surface-variant); }`,
})
export class AdjustDialog {
  protected item = inject<Item>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<AdjustDialog>);
  private api = inject(ApiService);
  private t = inject(TranslateService);
  protected saving = signal(false);
  protected error = signal<string | null>(null);
  protected form = inject(NonNullableFormBuilder).group({
    new_quantity: [Number(this.item.quantity), [Validators.required, Validators.min(0)]],
    note: ['', Validators.required],
  });

  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.api.adjustStock(this.item.id, { new_quantity: String(v.new_quantity), note: v.note }).subscribe({
      next: (r) => this.ref.close(r),
      error: (e) => {
        this.saving.set(false);
        this.error.set(errorText(e, this.t.instant('common.error')));
      },
    });
  }
}
