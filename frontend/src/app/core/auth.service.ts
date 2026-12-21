import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, map, of, switchMap, tap } from 'rxjs';
import { Me, Role } from './models';

interface Tokens {
  access: string;
  refresh?: string;
}

const ACCESS = 'access_token';
const REFRESH = 'refresh_token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  readonly user = signal<Me | null>(null);
  readonly isLoggedIn = computed(() => this.user() !== null);

  get accessToken(): string | null {
    return localStorage.getItem(ACCESS);
  }

  login(username: string, password: string): Observable<Me> {
    return this.http
      .post<Tokens>('/api/auth/token/', { username, password })
      .pipe(
        tap((t) => this.store(t)),
        switchMap(() => this.loadMe()),
      );
  }

  loadMe(): Observable<Me> {
    return this.http.get<Me>('/api/auth/me/').pipe(tap((u) => this.user.set(u)));
  }

  /** Called at startup: restores the session if a saved token still works. */
  restore(): Observable<unknown> {
    if (!this.accessToken) return of(null);
    return this.loadMe().pipe(
      catchError(() => {
        this.clear();
        return of(null);
      }),
    );
  }

  refresh(): Observable<string> {
    const refresh = localStorage.getItem(REFRESH);
    if (!refresh) throw new Error('No refresh token');
    return this.http.post<Tokens>('/api/auth/refresh/', { refresh }).pipe(
      tap((t) => this.store(t)),
      map((t) => t.access),
    );
  }

  logout() {
    this.clear();
    this.router.navigate(['/login']);
  }

  hasRole(...roles: Role[]): boolean {
    const u = this.user();
    return !!u && roles.includes(u.role);
  }

  private store(t: Tokens) {
    localStorage.setItem(ACCESS, t.access);
    if (t.refresh) localStorage.setItem(REFRESH, t.refresh);
  }

  private clear() {
    localStorage.removeItem(ACCESS);
    localStorage.removeItem(REFRESH);
    this.user.set(null);
  }
}
