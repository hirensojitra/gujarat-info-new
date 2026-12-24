import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { CookieService } from 'ngx-cookie-service';
import { environment } from 'src/environments/environment';

/**
 * Requests to our API carry the browser's session cookie (HttpOnly, set by the
 * server at sign-in): `withCredentials` lets the browser send it. GraphQL
 * calls also say "X-Session-Cookie: 1", so the server leaves sign-in tokens
 * out of its answers.
 *
 * A browser that still has the older readable `token` cookie sends it as
 * before, until the session check moves it over to the server's cookie.
 */
export const authTokenInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.GraphApi)) {
    return next(req);
  }
  const setHeaders: Record<string, string> = {};
  if (req.url.endsWith('/graphql')) setHeaders['X-Session-Cookie'] = '1';

  const legacy = inject(CookieService).get('token');
  const changesData = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  if (legacy && !req.headers.has('Authorization') && (changesData || req.url.includes('/soft-deleted'))) {
    setHeaders['Authorization'] = `Bearer ${legacy}`;
  }
  return next(req.clone({ withCredentials: true, setHeaders }));
};
