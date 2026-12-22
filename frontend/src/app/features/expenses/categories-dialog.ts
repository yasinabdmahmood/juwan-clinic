import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiService } from '../../core/api.service';
import { ExpenseCategory } from '../../core/models';
import { NotifyService } from '../../core/notify.service';

/** Admin: rename, add or retire expense categories. */
@Component({
  selector: 'app-categories-dialog',
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSlideToggleModule, TranslatePipe],
  template: `
    <h2 mat-dialog-title>{{ 'expenses.categories' | translate }}</h2>
    <mat-dialog-content>
      @for (c of rows(); track c.id) {
        <div class="line">
          <mat-form-field subscriptSizing="dynamic" class="grow">
            <mat-label>{{ 'departments.nameAr' | translate }}</mat-label>
            <input matInput [(ngModel)]="c.name_ar" lang="ar" dir="rtl" (change)="save(c)" />
          </mat-form-field>
          <mat-form-field subscriptSizing="dynamic" class="grow">
            <mat-label>{{ 'departments.nameEn' | translate }}</mat-label>
            <input matInput [(ngModel)]="c.name_en" lang="en" dir="ltr" (change)="save(c)" />
          </mat-form-field>
          <mat-slide-toggle
            [(ngModel)]="c.is_active"
            (change)="save(c)"
            [disabled]="c.code === 'purchases'"
            [attr.aria-label]="'expenses.inUse' | translate"
          >
            {{ 'expenses.inUse' | translate }}
          </mat-slide-toggle>
        </div>
      }
      <h3 class="section">{{ 'expenses.newCategory' | translate }}</h3>
      <form class="line" (ngSubmit)="add()">
        <mat-form-field subscriptSizing="dynamic" class="grow">
          <mat-label>{{ 'departments.nameAr' | translate }}</mat-label>
          <input matInput name="ar" [(ngModel)]="newAr" lang="ar" dir="rtl" required />
        </mat-form-field>
        <mat-form-field subscriptSizing="dynamic" class="grow">
          <mat-label>{{ 'departments.nameEn' | translate }}</mat-label>
          <input matInput name="en" [(ngModel)]="newEn" lang="en" dir="ltr" required />
        </mat-form-field>
        <button mat-stroked-button type="submit"><mat-icon>add</mat-icon>{{ 'common.add' | translate }}</button>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>{{ 'common.close' | translate }}</button>
    </mat-dialog-actions>
  `,
  styles: `
    .line { display: flex; gap: 8px; align-items: center; margin-block-end: 8px; flex-wrap: wrap; }
    .grow { flex: 1; min-width: 160px; }
    .section { font: var(--mat-sys-title-small); margin: 16px 0 8px; }
  `,
})
export class CategoriesDialog {
  private api = inject(ApiService);
  private notify = inject(NotifyService);
  protected rows = signal<ExpenseCategory[]>([]);
  protected newAr = '';
  protected newEn = '';

  constructor() {
    this.load();
  }

  private load() {
    this.api.expenseCategories().subscribe((c) => this.rows.set(c.map((x) => ({ ...x }))));
  }

  save(c: ExpenseCategory) {
    if (!c.name_ar.trim() || !c.name_en.trim()) return;
    this.api.updateExpenseCategory(c.id, { name_ar: c.name_ar, name_en: c.name_en, is_active: c.is_active }).subscribe({
      next: () => this.notify.success('common.saved'),
      error: (e) => this.notify.error(e),
    });
  }

  add() {
    if (!this.newAr.trim() || !this.newEn.trim()) return;
    this.api.createExpenseCategory({ name_ar: this.newAr, name_en: this.newEn }).subscribe({
      next: () => {
        this.newAr = this.newEn = '';
        this.notify.success('common.saved');
        this.load();
      },
      error: (e) => this.notify.error(e),
    });
  }
}
