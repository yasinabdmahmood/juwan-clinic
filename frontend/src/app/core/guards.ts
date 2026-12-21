import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { Role } from './models';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isLoggedIn() || inject(Router).createUrlTree(['/login']);
};

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return !auth.isLoggedIn() || inject(Router).createUrlTree(['/']);
};

/** Use with route data: { roles: ['admin'] } */
export const roleGuard: CanActivateFn = (route) => {
  const roles = (route.data?.['roles'] ?? []) as Role[];
  const auth = inject(AuthService);
  return auth.hasRole(...roles) || inject(Router).createUrlTree(['/']);
};
