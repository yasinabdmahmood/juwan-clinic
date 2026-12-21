import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

const withToken = (req: HttpRequest<unknown>, token: string | null) =>
  token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

const isAuthCall = (url: string) => url.includes('/api/auth/token/') || url.includes('/api/auth/refresh/');

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  if (!req.url.startsWith('/api') || isAuthCall(req.url)) return next(req);

  return next(withToken(req, auth.accessToken)).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse) || err.status !== 401) return throwError(() => err);
      // Access token expired: try one refresh, then retry the request.
      try {
        return auth.refresh().pipe(
          switchMap((token) => next(withToken(req, token))),
          catchError((e) => {
            auth.logout();
            return throwError(() => e);
          }),
        );
      } catch {
        auth.logout();
        return throwError(() => err);
      }
    }),
  );
};
