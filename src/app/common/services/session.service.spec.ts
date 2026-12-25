import { Subject } from 'rxjs';
import { NgZone } from '@angular/core';
import { SessionService } from './session.service';
import { safeReturnUrl } from '../helpers/return-url.helper';

describe('safeReturnUrl', () => {
  it('keeps a page of this site', () => expect(safeReturnUrl('/track/contacts?page=2')).toBe('/track/contacts?page=2'));
  it('uses the landing page when none was asked for', () => expect(safeReturnUrl(null)).toBe('/home'));
  it('refuses other sites', () => {
    for (const url of ['https://evil.example', '//evil.example', '/\\evil.example', '/a\\b', '/\t/evil.example', 'javascript:alert(1)', ['/a', '/b']]) {
      expect(safeReturnUrl(url)).withContext(String(url)).toBe('/home');
    }
  });
  it('never returns to a sign-in page', () => {
    expect(safeReturnUrl('/authentication/login?returnUrl=/home')).toBe('/home');
    expect(safeReturnUrl('/authentication-action/set-password')).toBe('/authentication-action/set-password');
  });
});

describe('SessionService', () => {
  const USER = { id: 'u1', email_verified: true };
  function setup(opts: { stored?: any; pending?: boolean } = {}) {
    let stored: any = 'stored' in opts ? opts.stored : { ...USER, image: 'photo.jpg' };
    const answers = new Subject<any>();
    const signedOut$ = new Subject<void>();
    const http = { post: jasmine.createSpy('post').and.returnValue(answers) };
    const auth = {
      signedOut$,
      isSignOutPending: () => !!opts.pending,
      finishSignOut: jasmine.createSpy('finishSignOut').and.resolveTo(),
      forgetUser: jasmine.createSpy('forgetUser').and.callFake(() => (stored = null)),
      saveSession: jasmine.createSpy('saveSession').and.callFake((_: any, u: any) => (stored = u)),
    };
    const cookie = { isLoggedIn: () => !!stored, getUser: () => stored, getLegacyToken: () => null };
    const service = new SessionService(http as any, auth as any, cookie as any, { isBrowser: () => true } as any, {} as any, {} as NgZone);
    spyOn(console, 'warn');
    return { service, http, auth, answers, signedOut$ };
  }
  const answer = (s: Subject<any>, value: any) => { s.next(value); s.complete(); };

  it('keeps the session when the server cannot be reached', async () => {
    const { service, auth, answers } = setup();
    const state = service.check();
    answers.error({ status: 502 });
    expect(await state).toBe('unknown');
    expect(auth.forgetUser).not.toHaveBeenCalled();
  });

  it('keeps the session when the server answers with an error (the bug)', async () => {
    const { service, auth, answers } = setup();
    const state = service.check();
    answer(answers, { errors: [{ message: 'Connection terminated' }], data: { validateToken: null } });
    expect(await state).toBe('unknown');
    expect(auth.forgetUser).not.toHaveBeenCalled();
  });

  it('forgets the user when the server says the session has ended', async () => {
    const { service, auth, answers } = setup();
    const state = service.check();
    answer(answers, { data: { validateToken: null } });
    expect(await state).toBe('out');
    expect(auth.forgetUser).toHaveBeenCalled();
  });

  it('keeps the photo address when the session is renewed', async () => {
    const { service, auth, answers } = setup();
    const state = service.check();
    answer(answers, { data: { validateToken: { user: USER } } });
    expect(await state).toBe('in');
    expect(auth.saveSession).toHaveBeenCalledWith(null, { ...USER, image: 'photo.jpg' });
  });

  it('asks the server once when the stored user is missing, for all who ask', async () => {
    const { service, http, answers } = setup({ stored: null });
    const both = Promise.all([service.isSignedIn(), service.isSignedIn()]);
    answer(answers, { data: { validateToken: { user: USER } } });
    expect(await both).toEqual([true, true]);
    expect(http.post).toHaveBeenCalledTimes(1);
  });

  it('finishes an earlier sign-out instead of signing back in', async () => {
    const { service, http, auth } = setup({ stored: null, pending: true });
    expect(await service.isSignedIn()).toBeFalse();
    expect(auth.finishSignOut).toHaveBeenCalled();
    expect(http.post).not.toHaveBeenCalled();
  });

  it('drops an answer that arrives after signing out', async () => {
    const { service, auth, answers, signedOut$ } = setup();
    const state = service.check();
    signedOut$.next();
    answer(answers, { data: { validateToken: { user: USER } } });
    expect(await state).toBe('unknown');
    expect(auth.saveSession).not.toHaveBeenCalled();
  });
});
