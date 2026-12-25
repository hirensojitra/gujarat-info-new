// src/app/common/guards/role.guard.ts
import { Injectable } from '@angular/core';
import {
  CanActivate,
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  Router,
  UrlTree
} from '@angular/router';
import { PlatformService }   from '../services/platform.service';
import { AuthCookieService } from '../services/auth-cookie.service';
import { Observable, from, of } from 'rxjs';
import { map, catchError, switchMap } from 'rxjs/operators';
import { RoleService } from '../services/role.service';
import { SessionService } from '../services/session.service';

/** Old short names used in route data, mapped to the codes in the roles table. */
const ROLE_ALIASES: Record<string, string> = { ADMIN: 'ADMINISTRATOR' };

/**
 * Role codes a route allows, from `data.roleCode` or `data.roles`
 * (both have been used), upper-cased to match the roles table.
 */
export function expectedRoleCodes(data: Record<string, any> | undefined): string[] {
  const raw = data?.['roleCode'] ?? data?.['roles'] ?? [];
  const list: unknown[] = Array.isArray(raw) ? raw : [raw];
  return list
    .filter((c): c is string => typeof c === 'string' && c.trim() !== '')
    .map((c) => c.trim().toUpperCase())
    .map((c) => ROLE_ALIASES[c] ?? c);
}

@Injectable({ providedIn: 'root' })
export class RoleGuard implements CanActivate {
  constructor(
    private platform: PlatformService,
    private authCookie: AuthCookieService,
    private rolesService: RoleService,
    private router: Router,
    private session: SessionService
  ) {}

  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): Observable<boolean|UrlTree> {
    if (!this.platform.isBrowser()) {
      return of(false);
    }
    return from(this.session.isSignedIn()).pipe(
      switchMap((signedIn) => this.checkRole(signedIn, route, state.url))
    );
  }

  private checkRole(
    signedIn: boolean,
    route: ActivatedRouteSnapshot,
    returnUrl: string
  ): Observable<boolean|UrlTree> {
    if (!signedIn) {
      return of(this.router.createUrlTree(
        ['/authentication/login'],
        { queryParams: { returnUrl }}
      ));
    }

    // The role from the signed-in user's details (kept in step by the session
    // check). This only decides which pages to show: the server checks the
    // role again on every request.
    const roleId = this.authCookie.getUser()?.role_id;
    if (!roleId) {
      return of(this.router.createUrlTree(
        ['/authentication/login'],
        { queryParams: { returnUrl }}
      ));
    }
    const userRoleId = String(roleId);

    const expectedCodes = expectedRoleCodes(route.data);
    if (!expectedCodes.length) {
      // A route behind RoleGuard with no roles configured is a mistake: deny, don't allow.
      return of(this.router.createUrlTree(['/broken-pages/unauthorized']));
    }

    return this.rolesService.getRoles().pipe(
      map(list => list.filter(r => expectedCodes.includes(r.code))),
      map(allowedRoles => {
        if (!allowedRoles.length) {
          // route data misconfigured
          return this.router.createUrlTree(['/broken-pages/unauthorized']);
        }
        if (allowedRoles.some(r => r.id === userRoleId)) {
          return true;
        }
        // user not in the allowed set
        return this.router.createUrlTree(
          ['/broken-pages/unauthorized'],
          { queryParams: { returnUrl, expected: expectedCodes.join(',') }}
        );
      }),
      catchError(() =>
        of(this.router.createUrlTree(['/broken-pages/unauthorized']))
      )
    );
  }
}
