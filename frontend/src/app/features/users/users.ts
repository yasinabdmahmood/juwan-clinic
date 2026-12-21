import { Component, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TranslatePipe } from '@ngx-translate/core';
import { combineLatest, debounceTime, distinctUntilChanged, map, of, startWith, switchMap, catchError, tap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Department, Page, ROLES, User } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { DeptNamePipe } from '../../shared/dept-name.pipe';
import { PasswordDialog } from './password-dialog';
import { UserDialog, UserDialogData } from './user-dialog';

@Component({
  selector: 'app-users',
  imports: [
    FormsModule,
    MatTableModule,
    MatPaginatorModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatChipsModule,
    MatMenuModule,
    MatTooltipModule,
    MatProgressBarModule,
    TranslatePipe,
    DeptNamePipe,
  ],
  templateUrl: './users.html',
  styles: `
    .filters { display: flex; gap: 16px; flex-wrap: wrap; }
    .filters mat-form-field { min-width: 220px; }
    .status-off { color: var(--mat-sys-error); }
    .empty { padding: 32px; text-align: center; color: var(--mat-sys-on-surface-variant); }
  `,
})
export class Users {
  private api = inject(ApiService);
  private dialog = inject(MatDialog);
  private notify = inject(NotifyService);

  protected roles = ROLES;
  protected columns = ['name', 'username', 'role', 'departments', 'status', 'actions'];

  protected search = signal('');
  protected role = signal('');
  protected pageIndex = signal(0);
  protected pageSize = signal(25);
  protected loading = signal(false);
  private reload = signal(0);

  protected departments = toSignal(this.api.departments(), { initialValue: [] as Department[] });

  protected page = toSignal(
    combineLatest([
      toObservable(this.search).pipe(debounceTime(300), distinctUntilChanged(), startWith('')),
      toObservable(this.role),
      toObservable(this.pageIndex),
      toObservable(this.pageSize),
      toObservable(this.reload),
    ]).pipe(
      debounceTime(0),
      tap(() => this.loading.set(true)),
      switchMap(([search, role, pageIndex, pageSize]) =>
        this.api.users({ search, role, page: pageIndex + 1, page_size: pageSize }).pipe(
          catchError((e) => {
            this.notify.error(e);
            return of({ count: 0, next: null, previous: null, results: [] } as Page<User>);
          }),
        ),
      ),
      tap(() => this.loading.set(false)),
    ),
    { initialValue: { count: 0, next: null, previous: null, results: [] } as Page<User> },
  );

  protected deptById(id: number): Department | undefined {
    return this.departments().find((d) => d.id === id);
  }

  protected onSearch(value: string) {
    this.search.set(value);
    this.pageIndex.set(0);
  }

  protected onRole(value: string) {
    this.role.set(value);
    this.pageIndex.set(0);
  }

  protected onPage(e: PageEvent) {
    this.pageIndex.set(e.pageIndex);
    this.pageSize.set(e.pageSize);
  }

  protected openUser(user?: User) {
    const data: UserDialogData = { user, departments: this.departments() };
    this.dialog
      .open(UserDialog, { data, width: '640px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((saved) => {
        if (saved) {
          this.notify.success(user ? 'users.updated' : 'users.created');
          this.reload.update((n) => n + 1);
        }
      });
  }

  protected setPassword(user: User) {
    this.dialog
      .open(PasswordDialog, { data: user, width: '440px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((done) => done && this.notify.success('users.passwordUpdated'));
  }

  protected toggleActive(user: User) {
    this.api.updateUser(user.id, { is_active: !user.is_active }).subscribe({
      next: () => {
        this.notify.success(user.is_active ? 'users.deactivated' : 'users.activated');
        this.reload.update((n) => n + 1);
      },
      error: (e) => this.notify.error(e),
    });
  }
}
