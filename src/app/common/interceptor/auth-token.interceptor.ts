import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { CookieService } from 'ngx-cookie-service';
import { environment } from 'src/environments/environment';

/**
 * Sends the sign-in token with REST requests to our API that need it:
 * anything that changes data (POST, PUT, PATCH, DELETE) and the deleted-posts
 * lists. The server allows those only for an Administrator or Owner.
 * Plain reads stay as they were, so public pages make no extra CORS preflight.
 */
export const authTokenInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.MasterApi) || req.headers.has('Authorization')) {
    return next(req);
  }
  const changesData = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  if (!changesData && !req.url.includes('/soft-deleted')) {
    return next(req);
  }
  const token = inject(CookieService).get('token');
  return next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req);
};
