import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Router } from '@angular/router';
import { AuthCookieService } from '../services/auth-cookie.service';
import { PlatformService } from '../services/platform.service';
import { SessionService } from '../services/session.service';
import { safeReturnUrl } from '../helpers/return-url.helper';

/**
 * For the sign-in, register and forgot-password pages: someone already signed
 * in goes straight to the page they wanted, or the landing page. (The web
 * server does the same before sending the page; see server.ts.)
 */
export const guestGuard: CanActivateFn = async (route: ActivatedRouteSnapshot) => {
  // Before any await: inject() only works at the start.
  const platform = inject(PlatformService);
  const session = inject(SessionService);
  const authCookie = inject(AuthCookieService);
  const router = inject(Router);

  if (!platform.isBrowser() || !(await session.isSignedIn())) return true;
  const returnUrl = safeReturnUrl(route.queryParamMap.get('returnUrl'));
  return authCookie.isEmailVerified()
    ? router.parseUrl(returnUrl)
    : router.createUrlTree(['/authentication/verify-email'], { queryParams: { returnUrl } });
};
