import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiService } from '../../core/api.service';
import { Item } from '../../core/models';
import { AppDatePipe } from '../../shared/dates';
import { LocalNamePipe, QtyPipe } from '../../shared/money';

/** Every stock change for one item: deliveries, visits, returns and corrections. */
@Component({
  selector: 'app-movements-dialog',
  imports: [MatDialogModule, MatTableModule, MatButtonModule, RouterLink, TranslatePipe, AppDatePipe, QtyPipe, LocalNamePipe],
  template: `
    <h2 mat-dialog-title>{{ 'inventory.historyTitle' | translate: { name: (item | localName) } }}</h2>
    <mat-dialog-content>
      <table mat-table [dataSource]="rows() ?? []" [attr.aria-label]="'inventory.history' | translate">
        <ng-container matColumnDef="when">
          <th mat-header-cell *matHeaderCellDef>{{ 'visits.date' | translate }}</th>
          <td mat-cell *matCellDef="let m">{{ m.created_at | appDate: 'datetime' }}</td>
        </ng-container>
        <ng-container matColumnDef="kind">
          <th mat-header-cell *matHeaderCellDef>{{ 'inventory.movement' | translate }}</th>
          <td mat-cell *matCellDef="let m">
            {{ 'movement.' + m.kind | translate }}
            @if (m.patient_id) {
              · <a [routerLink]="['/patients', m.patient_id]" (click)="ref.close()"><bdi>{{ m.patient_name }}</bdi></a>
            }
            @if (m.note) {
              <div class="muted"><bdi>{{ m.note }}</bdi></div>
            }
          </td>
        </ng-container>
        <ng-container matColumnDef="change">
          <th mat-header-cell *matHeaderCellDef>{{ 'inventory.change' | translate }}</th>
          <td mat-cell *matCellDef="let m" [class.plus]="+m.change > 0" [class.minus]="+m.change < 0">
            <bdi>{{ +m.change > 0 ? '+' : '' }}{{ m.change | qty }}</bdi>
          </td>
        </ng-container>
        <ng-container matColumnDef="balance">
          <th mat-header-cell *matHeaderCellDef>{{ 'inventory.balance' | translate }}</th>
          <td mat-cell *matCellDef="let m">{{ m.balance_after | qty }}</td>
        </ng-container>
        <ng-container matColumnDef="by">
          <th mat-header-cell *matHeaderCellDef>{{ 'inventory.by' | translate }}</th>
          <td mat-cell *matCellDef="let m">{{ m.by }}</td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="cols"></tr>
        <tr mat-row *matRowDef="let row; columns: cols"></tr>
        <tr class="mat-row" *matNoDataRow>
          <td class="empty" [attr.colspan]="cols.length">{{ 'common.noResults' | translate }}</td>
        </tr>
      </table>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>{{ 'common.close' | translate }}</button>
    </mat-dialog-actions>
  `,
  styles: `
    .plus { color: #2e7d32; font-weight: 500; }
    .minus { color: var(--mat-sys-error); font-weight: 500; }
    .muted { color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-small); }
    .empty { padding: 24px; text-align: center; }
    a { color: var(--mat-sys-primary); }
  `,
})
export class MovementsDialog {
  protected item = inject<Item>(MAT_DIALOG_DATA);
  protected ref = inject(MatDialogRef<MovementsDialog>);
  protected cols = ['when', 'kind', 'change', 'balance', 'by'];
  protected rows = toSignal(inject(ApiService).movements(this.item.id));
}
