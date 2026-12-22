import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable } from 'rxjs';

export interface ConfirmData {
  title: string; // translation key
  message: string; // translation key
  params?: Record<string, unknown>;
  confirm?: string; // translation key for the button
}

/** "Are you sure?" before anything that can't be undone. */
@Component({
  selector: 'app-confirm-dialog',
  imports: [MatDialogModule, MatButtonModule, TranslatePipe],
  template: `
    <h2 mat-dialog-title>{{ data.title | translate: data.params }}</h2>
    <mat-dialog-content>
      <p>{{ data.message | translate: data.params }}</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button [mat-dialog-close]="false" cdkFocusInitial>{{ 'common.cancel' | translate }}</button>
      <button mat-flat-button class="danger" [mat-dialog-close]="true">{{ (data.confirm ?? 'common.delete') | translate }}</button>
    </mat-dialog-actions>
  `,
  styles: `.danger { --mat-button-filled-container-color: var(--mat-sys-error); --mat-button-filled-label-text-color: var(--mat-sys-on-error); }`,
})
export class ConfirmDialog {
  protected data = inject<ConfirmData>(MAT_DIALOG_DATA);
}

export function confirm(dialog: MatDialog, data: ConfirmData): Observable<boolean> {
  return dialog.open(ConfirmDialog, { data, width: '420px', maxWidth: '95vw' }).afterClosed() as Observable<boolean>;
}
