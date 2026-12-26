import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { Role } from './models';

/** Keeps each role inside its own area. The API repeats this check on every request. */
export const roleGuard = (role: Role): CanActivateFn => () => {
  const auth = inject(AuthService);
  return auth.user()?.role === role || inject(Router).parseUrl(auth.homeUrl());
};

/** Sends a signed-in person from the login page to their dashboard. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return !auth.user() || inject(Router).parseUrl(auth.homeUrl());
};
