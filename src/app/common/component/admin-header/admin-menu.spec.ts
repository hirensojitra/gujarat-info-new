import { of, throwError } from 'rxjs';
import { ADMIN_MENU, MENU_GROUPS, filterMenuByRole } from './admin-menu';
import gu from '../../i18n/texts.gu';
import hi from '../../i18n/texts.hi';
import { RoleService } from '../../services/role.service';

const links = (role: string) => filterMenuByRole(ADMIN_MENU, role ? [role] : []).map((item) => item.link);

describe('admin menu', () => {
  it('has a name in every language and a rooted link on every item', () => {
    for (const item of ADMIN_MENU.flatMap((section) => [section, ...(section.subItems || [])])) {
      expect(gu[item.label]).toMatch(/[\u0a80-\u0aff]/);
      expect(hi[item.label]).toMatch(/[\u0900-\u097f]/);
      expect(item.link).toMatch(/^\//);
    }
  });

  it('puts every section but the dashboard in a known group, each with its own icon', () => {
    const sections = ADMIN_MENU.filter((item) => item.link !== '/dashboard');
    const groups = MENU_GROUPS.map((group) => group.id);
    expect(sections.every((item) => !!item.group && groups.includes(item.group))).toBeTrue();
    expect(new Set(ADMIN_MENU.map((item) => item.icon)).size).toBe(ADMIN_MENU.length);
  });

  it('shows each role only the pages it can open', () => {
    expect(links('VIEWER')).toEqual(['/dashboard', '/images', '/settings/image-manager', '/settings']);
    expect(links('ADMINISTRATOR')).toContain('/track');
    // These routes are for the Owner only.
    for (const link of ['/post-management', '/view/users', '/user-img', '/img-upload']) {
      expect(links('ADMINISTRATOR')).not.toContain(link);
      expect(links('OWNER')).toContain(link);
    }
  });
});

describe('RoleService.codesFor', () => {
  it('says when the roles failed to load, and gives them after a retry', () => {
    const service = new RoleService({} as any);
    const answers = [throwError(() => new Error('down')), of([{ id: '1', code: 'OWNER' }] as any)];
    spyOn(service, 'getRoles').and.callFake(() => answers.shift()!);
    const seen: (string[] | null)[] = [];
    service.codesFor('1').subscribe((codes) => seen.push(codes));
    service.retry();
    expect(seen).toEqual([null, ['OWNER']]);
  });
});
