import { of, throwError, firstValueFrom, Observable } from 'rxjs';
import { ActivatedRouteSnapshot, RouterStateSnapshot, UrlTree } from '@angular/router';
import { RoleGuard, expectedRoleCodes } from './role.guard';

const ROLES = [
  { id: 'r-owner', code: 'OWNER', name: 'Owner' },
  { id: 'r-admin', code: 'ADMINISTRATOR', name: 'Administrator' },
  { id: 'r-viewer', code: 'VIEWER', name: 'Viewer' },
];

function tokenFor(roleId: string): string {
  const b64url = (o: object) =>
    btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${b64url({ alg: 'HS256' })}.${b64url({ user_id: 'u1', role_id: roleId })}.sig`;
}

function makeGuard(opts: { roleId?: string; loggedIn?: boolean; browser?: boolean; rolesFail?: boolean }) {
  const created: any[] = [];
  const router = {
    createUrlTree: (cmds: any[], extras?: any) => {
      const tree = { cmds, extras } as unknown as UrlTree;
      created.push(tree);
      return tree;
    },
  };
  const authCookie = {
    isLoggedIn: () => opts.loggedIn ?? true,
    getToken: () => (opts.roleId ? tokenFor(opts.roleId) : null),
  };
  const roles = {
    getRoles: () => (opts.rolesFail ? throwError(() => new Error('down')) : of(ROLES)),
  };
  const platform = { isBrowser: () => opts.browser ?? true };
  const guard = new RoleGuard(platform as any, authCookie as any, roles as any, router as any);
  return { guard, created };
}

async function run(guard: RoleGuard, data: Record<string, any>): Promise<boolean | UrlTree> {
  const route = { data } as unknown as ActivatedRouteSnapshot;
  const state = { url: '/somewhere' } as RouterStateSnapshot;
  return firstValueFrom(guard.canActivate(route, state) as Observable<boolean | UrlTree>);
}

const isRedirectTo = (r: any, path: string) => typeof r === 'object' && r.cmds?.[0] === path;

describe('expectedRoleCodes', () => {
  it('reads roleCode', () => expect(expectedRoleCodes({ roleCode: ['OWNER'] })).toEqual(['OWNER']));
  it('reads the older roles key and upper-cases it', () =>
    expect(expectedRoleCodes({ roles: ['owner', 'administrator'] })).toEqual(['OWNER', 'ADMINISTRATOR']));
  it('maps admin to ADMINISTRATOR', () => expect(expectedRoleCodes({ roles: ['admin'] })).toEqual(['ADMINISTRATOR']));
  it('prefers roleCode over roles', () =>
    expect(expectedRoleCodes({ roleCode: ['OWNER'], roles: ['viewer'] })).toEqual(['OWNER']));
  it('accepts a single string', () => expect(expectedRoleCodes({ roleCode: 'owner' })).toEqual(['OWNER']));
  it('is empty when nothing is configured', () => {
    expect(expectedRoleCodes({})).toEqual([]);
    expect(expectedRoleCodes(undefined)).toEqual([]);
    expect(expectedRoleCodes({ roles: ['', null] })).toEqual([]);
  });
});

describe('RoleGuard', () => {
  it('lets an Owner into an Owner page', async () => {
    const { guard } = makeGuard({ roleId: 'r-owner' });
    expect(await run(guard, { roleCode: ['OWNER'] })).toBe(true);
  });

  it('lets an Administrator into an Owner/Administrator page set with the old roles key', async () => {
    const { guard } = makeGuard({ roleId: 'r-admin' });
    expect(await run(guard, { roles: ['owner', 'administrator'] })).toBe(true);
  });

  it('keeps a Viewer out of a page set with the old roles key (the bug)', async () => {
    const { guard } = makeGuard({ roleId: 'r-viewer' });
    const r = await run(guard, { roles: ['administrator', 'owner'] });
    expect(isRedirectTo(r, '/broken-pages/unauthorized')).toBeTrue();
  });

  it('keeps an Administrator out of an Owner-only page', async () => {
    const { guard } = makeGuard({ roleId: 'r-admin' });
    const r = await run(guard, { roleCode: ['OWNER'] });
    expect(isRedirectTo(r, '/broken-pages/unauthorized')).toBeTrue();
  });

  it('denies when a guarded page has no roles configured', async () => {
    const { guard } = makeGuard({ roleId: 'r-owner' });
    const r = await run(guard, {});
    expect(isRedirectTo(r, '/broken-pages/unauthorized')).toBeTrue();
  });

  it('denies when roles cannot be loaded', async () => {
    const { guard } = makeGuard({ roleId: 'r-owner', rolesFail: true });
    const r = await run(guard, { roleCode: ['OWNER'] });
    expect(isRedirectTo(r, '/broken-pages/unauthorized')).toBeTrue();
  });

  it('sends a signed-out user to login', async () => {
    const { guard } = makeGuard({ loggedIn: false });
    const r = await run(guard, { roleCode: ['OWNER'] });
    expect(isRedirectTo(r, '/authentication/login')).toBeTrue();
  });

  it('sends a user with a broken token to login', async () => {
    const { guard } = makeGuard({});
    const r = await run(guard, { roleCode: ['OWNER'] });
    expect(isRedirectTo(r, '/authentication/login')).toBeTrue();
  });
});
