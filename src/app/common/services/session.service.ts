// src/app/common/services/session.service.ts

import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { ActivatedRouteSnapshot, Router } from '@angular/router';
import { firstValueFrom, of } from 'rxjs';
import { catchError, map, takeUntil, timeout } from 'rxjs/operators';
import { AuthenticationService } from './authentication.service';
import { AuthCookieService } from './auth-cookie.service';
import { PlatformService } from './platform.service';
import { safeReturnUrl } from '../helpers/return-url.helper';
import { SKIP_GLOBAL_LOADER } from '../interceptor/http-loader.interceptor';
import { UserPublicInfo } from 'src/app/graphql/types/login.types';
import { environment } from 'src/environments/environment';

/** `unknown`: the server could not be asked, which says nothing about the session. */
export type SessionState = 'in' | 'out' | 'unknown';

const CHECK_SESSION = `query ValidateToken($token: String) {
  validateToken(token: $token) {
    user { id firstname middlename lastname number number_verified role_id email email_verified username }
  }
}`;

/** While a page stays open, its session is renewed this often. */
export const RENEW_EVERY_MS = 30 * 60 * 1000;
const ANSWER_WAIT_MS = 8000;

/**
 * Keeps this browser's idea of "signed in" in step with the server's session.
 *
 * Only a clear "no session" answer signs the user out. A server that is
 * restarting, slow or failing never does: the session is checked again later.
 */
@Injectable({ providedIn: 'root' })
export class SessionService implements OnDestroy {
  private running?: Promise<SessionState>;
  private lastCheck = 0;
  private timer?: ReturnType<typeof setInterval>;
  private readonly renewIfDue = () => this.renew();

  constructor(
    private http: HttpClient,
    private authService: AuthenticationService,
    private authCookie: AuthCookieService,
    private platform: PlatformService,
    private router: Router,
    private zone: NgZone
  ) {}

  /** Once, when the site opens: check the session, then keep renewing it while the page is used. */
  start(): void {
    if (!this.platform.isBrowser()) return;
    if (this.authCookie.isLoggedIn()) this.checkAndMove();
    this.zone.runOutsideAngular(() => {
      this.timer = setInterval(this.renewIfDue, 60 * 1000);
      document.addEventListener('visibilitychange', this.renewIfDue);
    });
  }

  /**
   * Is someone signed in? Known at once when this browser holds the user's
   * details; otherwise the server is asked, as its session may still be valid.
   */
  async isSignedIn(): Promise<boolean> {
    if (this.authCookie.isLoggedIn()) return true;
    if (!this.platform.isBrowser()) return false;
    if (this.authService.isSignOutPending()) {
      await this.authService.finishSignOut();
      return false;
    }
    return (await this.check()) === 'in';
  }

  /** Ask the server about the session, and renew it. Calls made meanwhile share the answer. */
  check(): Promise<SessionState> {
    this.running ??= this.ask().finally(() => (this.running = undefined));
    return this.running;
  }

  private ask(): Promise<SessionState> {
    this.lastCheck = Date.now();
    // A browser still holding the older readable token sends it this once; the
    // server answers with its own cookie and the readable one is deleted.
    const variables = { token: this.authCookie.getLegacyToken() };
    return firstValueFrom(
      this.http
        .post<any>(
          `${environment.GraphApi}/graphql`,
          { query: CHECK_SESSION, variables },
          { context: new HttpContext().set(SKIP_GLOBAL_LOADER, true) }
        )
        .pipe(
          timeout(ANSWER_WAIT_MS),
          // Signing out meanwhile drops the answer, so it can't sign back in.
          takeUntil(this.authService.signedOut$),
          map((answer) => this.accept(answer)),
          catchError((err) => {
            console.warn('Session check skipped: server unavailable', err?.message);
            return of<SessionState>('unknown');
          })
        ),
      { defaultValue: 'unknown' as SessionState }
    );
  }

  private accept(answer: any): SessionState {
    // The server answers a missing, expired or ended session with null and no
    // error. An error means it could not look, e.g. the database was away.
    if (answer?.errors?.length || answer?.data?.validateToken === undefined) {
      console.warn('Session check skipped: the server could not answer');
      return 'unknown';
    }
    const user: UserPublicInfo | undefined = answer.data.validateToken?.user;
    if (!user) {
      this.authService.forgetUser();
      return 'out';
    }
    // Keep what only the browser knows (the photo's address).
    const known = this.authCookie.getUser();
    this.authService.saveSession(null, known?.id === user.id ? { ...known, ...user } : user);
    return 'in';
  }

  private renew(): void {
    if (document.visibilityState !== 'visible' || !this.authCookie.isLoggedIn()) return;
    if (Date.now() - this.lastCheck < RENEW_EVERY_MS) return;
    this.zone.run(() => this.checkAndMove());
  }

  /**
   * Check, and leave a page that no longer fits: a page behind sign-in when the
   * session has ended (public pages stay as they are), or the email check when
   * the email is verified already.
   */
  private async checkAndMove(): Promise<void> {
    const state = await this.check();
    if (state === 'out' && this.pageNeedsSignIn()) {
      this.router.navigate(['/authentication/login'], { queryParams: { returnUrl: this.router.url } });
    } else if (
      state === 'in' &&
      this.router.url.startsWith('/authentication/verify-email') &&
      this.authCookie.isEmailVerified()
    ) {
      this.router.navigateByUrl(safeReturnUrl(this.router.parseUrl(this.router.url).queryParams['returnUrl']));
    }
  }

  /** The current page is behind a guard (the sign-in pages have one too, for the opposite). */
  private pageNeedsSignIn(): boolean {
    if (this.router.url.startsWith('/authentication/')) return false;
    let route: ActivatedRouteSnapshot | null = this.router.routerState.snapshot.root;
    for (; route; route = route.firstChild) {
      if (route.routeConfig?.canActivate?.length) return true;
    }
    return false;
  }

  ngOnDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      document.removeEventListener('visibilitychange', this.renewIfDue);
    }
  }
}
