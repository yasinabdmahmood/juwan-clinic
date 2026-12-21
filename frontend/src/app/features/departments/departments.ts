import { Component, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { TranslatePipe } from '@ngx-translate/core';
import { switchMap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Department } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { DepartmentDialog } from './department-dialog';

@Component({
  selector: 'app-departments',
  imports: [MatTableModule, MatButtonModule, MatIconModule, TranslatePipe],
  template: `
    <div class="page">
      <div class="page-header">
        <h1>{{ 'departments.title' | translate }}</h1>
        <button mat-flat-button (click)="open()">
          <mat-icon>add</mat-icon>
          {{ 'departments.add' | translate }}
        </button>
      </div>
      <div class="surface-card">
        <table mat-table [dataSource]="departments()" [attr.aria-label]="'departments.title' | translate">
          <ng-container matColumnDef="name_ar">
            <th mat-header-cell *matHeaderCellDef>{{ 'departments.nameAr' | translate }}</th>
            <td mat-cell *matCellDef="let d" lang="ar" dir="rtl">{{ d.name_ar }}</td>
          </ng-container>
          <ng-container matColumnDef="name_en">
            <th mat-header-cell *matHeaderCellDef>{{ 'departments.nameEn' | translate }}</th>
            <td mat-cell *matCellDef="let d" lang="en" dir="ltr">{{ d.name_en }}</td>
          </ng-container>
          <ng-container matColumnDef="status">
            <th mat-header-cell *matHeaderCellDef>{{ 'users.status' | translate }}</th>
            <td mat-cell *matCellDef="let d" [class.status-off]="!d.is_active">
              {{ (d.is_active ? 'users.active' : 'users.inactive') | translate }}
            </td>
          </ng-container>
          <ng-container matColumnDef="actions">
            <th mat-header-cell *matHeaderCellDef>
              <span class="visually-hidden">{{ 'common.actions' | translate }}</span>
            </th>
            <td mat-cell *matCellDef="let d">
              <button
                mat-icon-button
                (click)="open(d)"
                [attr.aria-label]="'common.editItem' | translate: { name: d.name_en }"
              >
                <mat-icon>edit</mat-icon>
              </button>
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr>
          <tr mat-row *matRowDef="let row; columns: columns"></tr>
          <tr class="mat-row" *matNoDataRow>
            <td class="empty" [attr.colspan]="columns.length">{{ 'common.noResults' | translate }}</td>
          </tr>
        </table>
      </div>
    </div>
  `,
  styles: `
    .status-off { color: var(--mat-sys-error); }
    .empty { padding: 32px; text-align: center; color: var(--mat-sys-on-surface-variant); }
  `,
})
export class Departments {
  private api = inject(ApiService);
  private dialog = inject(MatDialog);
  private notify = inject(NotifyService);
  private reload = signal(0);

  protected columns = ['name_ar', 'name_en', 'status', 'actions'];
  protected departments = toSignal(toObservable(this.reload).pipe(switchMap(() => this.api.departments())), {
    initialValue: [] as Department[],
  });

  open(dept?: Department) {
    this.dialog
      .open(DepartmentDialog, { data: dept, width: '480px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((saved) => {
        if (saved) {
          this.notify.success('common.saved');
          this.reload.update((n) => n + 1);
        }
      });
  }
}
