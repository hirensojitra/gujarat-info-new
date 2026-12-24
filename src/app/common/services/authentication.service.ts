import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable } from 'rxjs';
import { Router } from '@angular/router';
import { AuthCookieService } from './auth-cookie.service';
import { UserPublicInfo } from 'src/app/graphql/types/login.types';
import { environment } from 'src/environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthenticationService {
  private userSubject = new BehaviorSubject<UserPublicInfo | null>(
    this.loadUser()
  );
  public user$ = this.userSubject.asObservable();
  private apiUrl = environment.MasterApi + '/auth/avatar/';
  constructor(
    private authCookie: AuthCookieService,
    private router: Router,
    private http: HttpClient
  ) {}
  private loadUser(): UserPublicInfo | null {
    const user = this.authCookie.getUser();
    return user;
  }

  /** Get the current user value */
  public getUser(): UserPublicInfo | null {
    const u = this.userSubject.value;
    // A copy: the stored user may be a read-only object from a server response.
    return u ? { ...u, image: u.image || `${this.apiUrl}${u.id}` } : null;
  }

  /** Save user in a cookie and broadcast it */
  public setUser(user: UserPublicInfo, rememberMe: boolean = false): void {
    this.authCookie.setUser(user, rememberMe);
    this.userSubject.next(user);
  }

  /** Safely update just the image URL */
  public setImageUrl(imageUrl: string | null): void {
    const currentUser = this.userSubject.value;
    if (currentUser) {
      const updatedUser = { ...currentUser, image: imageUrl }; // clone to prevent mutation loop
      this.setUser(updatedUser);
    }
  }

  /**
   * Sign out on this device: the server removes its session cookie, and the
   * stored user details are cleared. "Sign out of all devices" is in Settings.
   */
  public logout(): void {
    this.http
      .post(
        `${environment.GraphApi}/graphql`,
        { query: 'mutation { signOut }' },
        { withCredentials: true, headers: { 'X-Session-Cookie': '1' } }
      )
      .subscribe({ error: () => {} });
    this.authCookie.removeLegacyToken();
    this.authCookie.removeUser();
    this.userSubject.next(null);
    this.router.navigate(['/authentication/login']);
  }

  /** True if a user is signed in on this device (the server checks the session itself). */
  public isLoggedIn(): boolean {
    return !!this.getUser();
  }

  /** Check if session has 'remember me' enabled */
  public isRememberMe(): boolean {
    return this.authCookie.isRememberMe();
  }

  /**
   * After a sign-in: keep the user's details. The session itself is the
   * server's HttpOnly cookie, set by the sign-in response, so `_token` (empty
   * for current pages) is not stored.
   */
  public saveSession(
    _token: string | null | undefined,
    user: UserPublicInfo,
    rememberMe: boolean = this.authCookie.isRememberMe()
  ): void {
    this.authCookie.removeLegacyToken();
    this.setUser(user, rememberMe);
  }
}
