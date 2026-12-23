import { Injectable } from '@angular/core';

/**
 * The "Remember me" choice on the sign-in page, shared so the Google button
 * (which sits outside the login form) honours it too.
 */
@Injectable({ providedIn: 'root' })
export class RememberMeService {
  value = false;
}
