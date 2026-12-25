import { Injectable } from '@angular/core';
import { jwtDecode } from 'jwt-decode';
import { CookieService } from 'ngx-cookie-service';
import { environment } from 'src/environments/environment';
import { UserPublicInfo } from 'src/app/graphql/types/login.types';

@Injectable({
  providedIn: 'root',
})
export class AuthCookieService {
  private cookieOptions = {
    path: '/',
    secure: environment.production, // Use secure cookies in production
    // Lax: also sent when a link on another site opens a page here, so the web
    // server can skip the sign-in screen. It holds no sign-in secret.
    sameSite: 'Lax' as const,
    httpOnly: false, // Set to true if using SameSite=None
  };

  constructor(private cookie: CookieService) {}

  /*
   * The sign-in itself is the server's `pn_session` cookie: HttpOnly, so this
   * page (or a script injected into it) can't read it. The browser sends it
   * to the API by itself. What the page keeps is only:
   *   - `user`: the signed-in user's public details, for the menus and guards
   *   - `remember`: whether "Remember me" was ticked
   * The server checks the real session on every request.
   *
   * `token` is the older, readable sign-in cookie. It is only read once, to
   * move an existing session over to the server's cookie, then deleted.
   */

  /** The older readable sign-in token, if this browser still has one. */
  getLegacyToken(): string | null {
    return this.cookie.get('token') || null;
  }

  removeLegacyToken(): void {
    this.cookie.delete('token', this.cookieOptions.path);
  }

  setUser(user: UserPublicInfo, rememberMe: boolean = this.isRememberMe()): void {
    const expires = rememberMe ? this.getFutureDate(7) : this.getFutureDate(1);
    this.cookie.set('user', JSON.stringify(user), {
      ...this.cookieOptions,
      expires: expires,
    });
    if (rememberMe) {
      this.cookie.set('remember', '1', { ...this.cookieOptions, expires });
    } else {
      this.cookie.delete('remember', this.cookieOptions.path);
    }
  }

  getUser(): UserPublicInfo | null {
    const userJson = this.cookie.get('user');
    if (!userJson) return null;
    try {
      return JSON.parse(userJson);
    } catch {
      return null;
    }
  }

  removeUser(): void {
    this.cookie.delete('user', this.cookieOptions.path);
    this.cookie.delete('remember', this.cookieOptions.path);
  }

  setOtpToken(token: string, expiresAt: string): void {
    const expiryDate = new Date(expiresAt);
    this.cookie.set('otp_token', token, {
      ...this.cookieOptions,
      expires: expiryDate,
    });
    this.cookie.set('otp_expires_at', expiresAt, {
      ...this.cookieOptions,
      expires: expiryDate,
    });
  }

  getOtpToken(): string | null {
    return this.cookie.get('otp_token') || null;
  }

  removeOtpToken(): void {
    this.cookie.delete('otp_token', this.cookieOptions.path);
    this.cookie.delete('otp_expires_at', this.cookieOptions.path);
  }

  /** Signed in as far as this page knows; the server has the final word. */
  isLoggedIn(): boolean {
    return !!this.getUser();
  }

  isEmailVerified(): boolean {
    const user = this.getUser();
    return user ? user.email_verified : false;
  }

  private getFutureDate(days: number): Date {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date;
  }

  isRememberMe(): boolean {
    if (this.cookie.get('remember') === '1') return true;
    const token = this.getLegacyToken();
    if (!token) return false;
    try {
      const decoded: any = jwtDecode(token);
      if (decoded && decoded.exp && decoded.iat) {
        const diffDays = (decoded.exp - decoded.iat) / (60 * 60 * 24);
        return diffDays > 2;
      }
    } catch (e) {
      // Ignored
    }
    return false;
  }
}
