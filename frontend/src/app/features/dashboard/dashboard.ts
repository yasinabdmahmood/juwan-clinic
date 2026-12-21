import { Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../../core/auth.service';
import { DeptNamePipe } from '../../shared/dept-name.pipe';

@Component({
  selector: 'app-dashboard',
  imports: [MatIconModule, TranslatePipe, DeptNamePipe],
  template: `
    @if (auth.user(); as user) {
      <div class="page">
        <div class="page-header">
          <h1>{{ 'dashboard.welcome' | translate: { name: user.first_name || user.username } }}</h1>
        </div>
        <div class="row g-3">
          <div class="col-12 col-md-6 col-xl-4">
            <section class="surface-card info" aria-labelledby="role-title">
              <mat-icon aria-hidden="true">badge</mat-icon>
              <div>
                <h2 id="role-title">{{ 'dashboard.yourRole' | translate }}</h2>
                <p>{{ 'roles.' + user.role | translate }}</p>
              </div>
            </section>
          </div>
          <div class="col-12 col-md-6 col-xl-4">
            <section class="surface-card info" aria-labelledby="dept-title">
              <mat-icon aria-hidden="true">apartment</mat-icon>
              <div>
                <h2 id="dept-title">{{ 'dashboard.yourDepartments' | translate }}</h2>
                @if (user.sees_all_departments) {
                  <p>{{ 'dashboard.allDepartments' | translate }}</p>
                } @else if (user.departments.length) {
                  <ul class="dept-list">
                    @for (d of user.departments; track d.id) {
                      <li>{{ d | deptName }}</li>
                    }
                  </ul>
                } @else {
                  <p>{{ 'dashboard.noDepartments' | translate }}</p>
                }
              </div>
            </section>
          </div>
        </div>
        <p class="hint">{{ 'dashboard.comingSoon' | translate }}</p>
      </div>
    }
  `,
  styles: `
    .info {
      display: flex;
      gap: 16px;
      align-items: flex-start;
      height: 100%;
      mat-icon { color: var(--mat-sys-primary); font-size: 32px; width: 32px; height: 32px; }
      h2 { font: var(--mat-sys-title-medium); margin: 0 0 4px; }
      p, ul { margin: 0; color: var(--mat-sys-on-surface-variant); }
      .dept-list { padding-inline-start: 18px; }
    }
    .hint { margin-block-start: 24px; color: var(--mat-sys-on-surface-variant); }
  `,
})
export class Dashboard {
  protected auth = inject(AuthService);
}
