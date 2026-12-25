import { Component, OnInit, OnDestroy, Input } from '@angular/core';
import { I18n } from '../../i18n/i18n.service';
import { Subscription, Observable, of } from 'rxjs';
import { environment } from 'src/environments/environment';
import { NavigationEnd, Router } from '@angular/router';
import { ABSService } from 'projects/angular-bootstrap-sidebar/src/public-api';
import { AuthenticationService } from '../../services/authentication.service';
import { UserPublicInfo } from 'src/app/graphql/types/login.types';
import { RoleService } from '../../services/role.service';
import { filter, map, switchMap } from 'rxjs/operators';
import { ADMIN_MENU, MenuItem, filterMenuByRole } from './admin-menu';

export type { MenuItem } from './admin-menu';

@Component({
  selector: 'admin-header',
  templateUrl: './admin-header.component.html',
  styleUrls: ['./admin-header.component.scss'],
})
export class AdminHeaderComponent implements OnInit, OnDestroy {
  @Input() menuHover = true;
  @Input() toggleOutside = true;
  @Input() logo = 'assets/images/svg/logo-large.svg';
  @Input() compactLogo = 'assets/images/svg/logo.svg';
  menuStatus$: Observable<boolean>;

  /** Header title: the menu section of the current page. */
  sectionTitle = 'PostNew';
  imageUrl = '';
  /** Shown in place of a photo: drawn here, so the name never leaves the app. */
  initials = '';
  userFullName = 'User Name';
  user: UserPublicInfo | null = null;
  public roles: string[] = []; // Declared as public

  private subscriptions = new Subscription();

  originalMenu: MenuItem[] = ADMIN_MENU;
  filteredMenu: MenuItem[] | null = null;

  constructor(
    private i18n: I18n,
    private router: Router,
    public ABSService: ABSService,
    private authService: AuthenticationService,
    private roleService: RoleService
  ) {
    this.menuStatus$ = this.ABSService.getMenuStatus();
  }

  ngOnInit(): void {
    this.sectionTitle = this.sectionFor(this.router.url);
    this.subscriptions.add(
      this.router.events
        .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
        .subscribe((e) => (this.sectionTitle = this.sectionFor(e.urlAfterRedirects)))
    );

    this.subscriptions.add(this.i18n.changed.subscribe(() => this.showMenu()));

    // Track current user for display
    this.subscriptions.add(
      this.authService.user$
        .pipe(
          switchMap((u) => {
            if (!u) {
              return of({ user: null, roles: [] });
            }
            // When the roles cannot be loaded, still show the name and sign-out.
            return this.roleService
              .codesFor(u.role_id)
              .pipe(map((codes) => ({ user: u, roles: codes ?? [] })));
          })
        )
        .subscribe(({ user, roles }) => {
          this.user = user;
          this.roles = roles;
          // Signed out: user is null, so read nothing from it.
          const first = (user?.firstname || '').trim();
          const last = (user?.lastname || '').trim();
          this.userFullName = [first, last].filter(Boolean).join(' ') || 'User Name';
          this.imageUrl = this.photoUrlFor(user);
          this.initials = (first.charAt(0) + last.charAt(0)).toUpperCase() || 'U';
          this.showMenu();
        })
    );
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  toggleMenu(): void {
    this.ABSService.toggleMenu();
  }

  logout(): void {
    this.authService.logout();
  }

  /**
   * The signed-in user's photo. The sign-in answer carries no photo address, so
   * ask the server for it by user id; fallback=none makes it answer 404 when there
   * is no photo, and the image's error handler then shows the initials.
   */
  private photoUrlFor(user: UserPublicInfo | null): string {
    if (!user?.id) return '';
    const own = `${environment.MasterApi}/auth/avatar/${user.id}`;
    const base = user.image && !user.image.startsWith(own) ? user.image : own;
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}thumb=true&fallback=none`;
  }

  /**
   * The top-level menu label for a page: the section whose link (or one of its
   * sub-links) is the longest match for the address, e.g. /election/parties -> Elections.
   */
  private sectionFor(url: string): string {
    const path = (url || '').split(/[?#]/)[0].replace(/\/+$/, '') || '/';
    const norm = (link?: string) => (link ? '/' + link.replace(/^\/+|\/+$/g, '') : '');
    const matches = (link: string) => !!link && (path === link || path.startsWith(link + '/'));
    let best = { label: 'PostNew', length: 0 };
    for (const section of this.originalMenu) {
      for (const link of [section.link, ...(section.subItems || []).map((s) => s.link)].map(norm)) {
        if (matches(link) && link.length > best.length) best = { label: section.label, length: link.length };
      }
    }
    return best.label;
  }

  /** The sidebar draws the labels as they are, so they are translated here. */
  private showMenu(): void {
    const translate = (item: MenuItem): MenuItem => ({
      ...item,
      label: this.i18n.t(item.label),
      subItems: item.subItems?.map(translate),
    });
    this.filteredMenu = filterMenuByRole(this.originalMenu, this.roles).map(translate);
  }
}
