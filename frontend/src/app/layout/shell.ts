import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { map } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { LanguageService } from '../core/language.service';
import { NAV_ITEMS } from './nav';

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    MatDividerModule,
    MatTooltipModule,
    TranslatePipe,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  protected auth = inject(AuthService);
  protected lang = inject(LanguageService);

  // Tablets in portrait get an overlay menu; desktops keep it open.
  protected isNarrow = toSignal(
    inject(BreakpointObserver).observe('(max-width: 959px)').pipe(map((r) => r.matches)),
    { initialValue: false },
  );

  // Desktop only: shrink the sidebar to an icon strip. Remembered across visits.
  protected collapsed = signal(localStorage.getItem('sidebarCollapsed') === '1');
  protected isCollapsed = computed(() => this.collapsed() && !this.isNarrow());

  protected toggleCollapsed() {
    const next = !this.collapsed();
    this.collapsed.set(next);
    localStorage.setItem('sidebarCollapsed', next ? '1' : '0');
  }

  protected navItems = computed(() => {
    const role = this.auth.user()?.role;
    return NAV_ITEMS.filter((i) => !i.roles || (role && i.roles.includes(role)));
  });

  protected initials = computed(() => {
    const u = this.auth.user();
    if (!u) return '';
    return ((u.first_name[0] ?? '') + (u.last_name[0] ?? '')).toUpperCase() || u.username[0].toUpperCase();
  });
}
