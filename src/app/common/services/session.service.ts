// src/app/common/services/session.service.ts

import { Injectable, OnDestroy } from '@angular/core';
import { Apollo } from 'apollo-angular';
import { Subscription } from 'rxjs';
import { Router } from '@angular/router';
import { AuthenticationService } from './authentication.service';
import { AuthCookieService } from './auth-cookie.service';
import { VALIDATE_TOKEN } from 'src/app/graphql/queries/authentication.queries';

/**
 * True only when the server actually rejected the token: a GraphQL error from
 * validateToken (bad signature, malformed token) or an HTTP 401/403.
 * Network failures and 5xx responses are not a verdict on the session.
 */
export function isAuthFailure(err: any): boolean {
  if (err?.graphQLErrors?.length) return true;
  const status = err?.networkError?.status ?? err?.networkError?.statusCode ?? err?.status;
  return status === 401 || status === 403;
}

@Injectable({ providedIn: 'root' })
export class SessionService implements OnDestroy {
  private sessionSub?: Subscription;
  constructor(
    private apollo: Apollo,
    private authService: AuthenticationService,
    private authCookie: AuthCookieService,
    private router: Router
  ) {}
  /**
   * Check the session with the server (and renew it). A browser still holding
   * the older readable token sends it this once: the server answers with its
   * HttpOnly cookie, and the readable one is deleted in handleResponse.
   */
  startSessionSync(): void {
    const token = this.authCookie.getLegacyToken();
    this.sessionSub = this.apollo
      .watchQuery<any>({
        query: VALIDATE_TOKEN,
        variables: { token },
        fetchPolicy: 'network-only',
      })
      .valueChanges.subscribe(
        ({ data }) => this.handleResponse(data.validateToken),
        (err) => this.handleError(err)
      );
  }
  private handleResponse(payload: { token?: string; user?: any }) {
    if (payload?.user) {
      // The renewed session is in the server's cookie; keep the user in step.
      this.authService.saveSession(null, payload.user);
      if (this.router.url.startsWith('/authentication')) {
        if (payload.user.email_verified) {
          this.router.navigate(['/home']);
        } else {
          this.router.navigate(['/authentication/verify-email']);
        }
      }
    } else {
      // invalid / expired → clear session and go to login
      this.authService.logout();
      this.router.navigate(['/authentication/login']);
    }
  }

  private handleError(err: any) {
    if (!isAuthFailure(err)) {
      // Server unreachable, restarting or erroring: the session may be fine,
      // so keep it. The next check (next page load) will validate it again.
      console.warn('Session check skipped: server unavailable', err?.message);
      return;
    }
    console.error('Session validation failed', err);
    this.authService.logout();
    this.router.navigate(['/authentication/login']);
  }

  ngOnDestroy() {
    this.sessionSub?.unsubscribe();
  }
}
