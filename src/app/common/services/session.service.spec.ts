import { Subject } from 'rxjs';
import { SessionService, isAuthFailure } from './session.service';

describe('isAuthFailure', () => {
  it('is true when the server rejects the token (GraphQL error)', () =>
    expect(isAuthFailure({ graphQLErrors: [{ message: 'invalid signature' }] })).toBeTrue());
  it('is true for HTTP 401 and 403', () => {
    expect(isAuthFailure({ networkError: { status: 401 } })).toBeTrue();
    expect(isAuthFailure({ networkError: { statusCode: 403 } })).toBeTrue();
  });
  it('is false when the server cannot be reached', () =>
    expect(isAuthFailure({ graphQLErrors: [], networkError: { status: 0, message: 'Http failure response' } })).toBeFalse());
  it('is false for server errors (5xx)', () =>
    expect(isAuthFailure({ graphQLErrors: [], networkError: { status: 502 } })).toBeFalse());
  it('is false for an unknown error', () => {
    expect(isAuthFailure(undefined)).toBeFalse();
    expect(isAuthFailure(new Error('boom'))).toBeFalse();
  });
});

describe('SessionService', () => {
  function setup() {
    const results = new Subject<any>();
    const apollo = { watchQuery: () => ({ valueChanges: results }) };
    const auth = {
      getToken: () => 'tok',
      logout: jasmine.createSpy('logout'),
      saveSession: jasmine.createSpy('saveSession'),
    };
    const router = { url: '/dashboard', navigate: jasmine.createSpy('navigate') };
    const service = new SessionService(apollo as any, auth as any, router as any);
    spyOn(console, 'warn');
    spyOn(console, 'error');
    service.startSessionSync();
    return { results, auth, router };
  }

  it('keeps the session when the server is unreachable', () => {
    const { results, auth, router } = setup();
    results.error({ graphQLErrors: [], networkError: { status: 0 } });
    expect(auth.logout).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('signs out when the server rejects the token', () => {
    const { results, auth, router } = setup();
    results.error({ graphQLErrors: [{ message: 'jwt malformed' }] });
    expect(auth.logout).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/authentication/login']);
  });

  it('signs out when the token is expired (null answer)', () => {
    const { results, auth } = setup();
    results.next({ data: { validateToken: null } });
    expect(auth.logout).toHaveBeenCalled();
  });

  it('saves the refreshed token on a valid answer', () => {
    const { results, auth } = setup();
    results.next({ data: { validateToken: { token: 'new', user: { id: 'u1', email_verified: true } } } });
    expect(auth.saveSession).toHaveBeenCalledWith('new', { id: 'u1', email_verified: true });
    expect(auth.logout).not.toHaveBeenCalled();
  });
});
