import { Component, OnInit, OnDestroy, Input } from '@angular/core';
import { Subscription, Observable, of } from 'rxjs';
import { environment } from 'src/environments/environment';
import { NavigationEnd, Router } from '@angular/router';
import { ABSService } from 'projects/angular-bootstrap-sidebar/src/public-api';
import { AuthenticationService } from '../../services/authentication.service';
import { UserPublicInfo } from 'src/app/graphql/types/login.types';
import { RoleService } from '../../services/role.service';
import { filter, map, switchMap } from 'rxjs/operators';

export interface MenuItem {
  label: string;
  icon?: string;
  link?: string;
  title?: string;
  subItems?: MenuItem[];
  role?: string[];
}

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

  originalMenu: MenuItem[] = [
    {
      label: 'Master Data',
      icon: 'fa-database',
      link: '/view',
      role: ['OWNER', 'ADMINISTRATOR'],
      subItems: [
        {
          label: 'Districts',
          link: '/view/district',
        },
        {
          label: 'Taluka',
          link: '/view/taluka',
        },
        {
          label: 'Village',
          link: '/view/village',
        },
        {
          label: 'Cities',
          link: '/view/city',
        },
        {
          label: 'All Users',
          link: '/view/users',
          role: ['OWNER'],
        },
      ],
    },
    {
      label: 'Elections',
      icon: 'fa-users',
      link: '/election',
      role: ['ADMINISTRATOR', 'OWNER'],
      subItems: [
        {
          label: 'Political Parties',
          link: '/election/parties',
        },
        {
          label: 'Organizations',
          link: '/election/organizations',
        },
        {
          label: 'Candidates',
          link: '/election/candidates',
        },
        {
          label: '🗳️ Poster Hub',
          link: '/election/poster-hub',
        },
        {
          label: '🎨 Template Editor',
          link: '/election/template-editor',
        },
      ],
    },
    {
      label: 'Dashboard',
      icon: 'fa-tachometer',
      link: '/dashboard',
    },

    {
      label: 'Tracking',
      icon: 'fa-line-chart',
      link: '/track',
      role: ['OWNER', 'ADMINISTRATOR'],
    },
    {
      label: 'SVG',
      icon: 'fa-users',
      link: '/img-upload',
      role: ['OWNER'],
    }, 
    {
      label: 'Images',
      icon: 'fa-image',
      link: '/img',
      role: ['ADMINISTRATOR', 'OWNER'],
    },
    {
      label: 'User Images',
      icon: 'fa-image',
      link: '/user-img',
      role: ['OWNER'],
    },
    {
      label: 'Canvas Generator',
      icon: 'fa-image',
      link: '/images',
      subItems: [
        {
          label: 'Image List',
          link: '/images/list',
        },
        // {
        //   label: 'Image Editor',
        //   link: '/images/generate',
        //   role: ['ADMINISTRATOR', 'OWNER'],
        // },
        {
          label: 'Post Generate',
          link: '/images/post-generate',
          role: ['OWNER', 'ADMINISTRATOR'],
        },
        {
          label: 'Image Deleted',
          link: '/images/deleted',
          role: ['ADMINISTRATOR', 'OWNER'],
        },
      ],
    },
    {
      label: 'Post Management',
      icon: 'fa-file',
      link: '/post-management',
      role: ['ADMINISTRATOR', 'OWNER'],
      subItems: [
        {
          label: 'Post Category',
          link: '/post-management/post-category',
          role: ['ADMINISTRATOR', 'OWNER'],
          icon: 'fa-folder',
        },
        {
          label: 'Post Subcategory',
          link: '/post-management/post-subcategory',
          role: ['ADMINISTRATOR', 'OWNER'],
          icon: 'fa-folder-open',
        },
      ],
    },
    {
      label: 'Frame Management',
      icon: 'fa-square',
      link: '/frame-management',
      role: ['ADMINISTRATOR', 'OWNER'],
    },
    {
      label: 'Image Manager',
      icon: 'fa-picture-o',
      link: '/settings/image-manager',
      role: ['ADMINISTRATOR', 'VIEWER', 'OWNER'],
    },
    {
      label: 'My Account',
      icon: 'fa-user-circle-o',
      link: '/settings',
      role: ['ADMINISTRATOR', 'VIEWER', 'OWNER'],
      subItems: [
        { label: 'My profile', link: 'settings/profile' },
        { label: 'Login & security', link: 'settings/security' },
      ],
    },
  ];
  filteredMenu$: Observable<MenuItem[]>;

  constructor(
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

    // Track current user for display
    this.subscriptions.add(
      this.authService.user$
        .pipe(
          switchMap((u) => {
            if (!u) {
              return of({ user: null, roles: [] });
            }
            return this.roleService.getRoles().pipe(
              map((roles) => {
                const userRole = roles.find((r) => r.id === u.role_id);
                return { user: u, roles: userRole ? [userRole.code] : [] };
              })
            );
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
          this.filteredMenu$ = of(this.filterMenuItemsByRole(roles));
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

  private filterMenuItemsByRole(userRoles: string[]): MenuItem[] {
    return this.originalMenu
      .map((menuItem) => this.filterMenuItem(menuItem, userRoles))
      .filter((item) => item !== null) as MenuItem[];
  }

  private filterMenuItem(
    menuItem: MenuItem,
    userRoles: string[]
  ): MenuItem | null {
    const hasAccessToMenuItem = this.hasAccess(menuItem.role, userRoles);
    if (hasAccessToMenuItem) {
      const filteredSubItems = menuItem.subItems
        ? (menuItem.subItems
            .map((subItem) => this.filterMenuItem(subItem, userRoles))
            .filter((item) => item !== null) as MenuItem[])
        : [];
      if (hasAccessToMenuItem || filteredSubItems.length > 0) {
        return {
          ...menuItem,
          subItems: filteredSubItems.length > 0 ? filteredSubItems : undefined,
        };
      }
    }
    return null;
  }

  private hasAccess(requiredRoles?: string[], userRoles?: string[]): boolean {
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }
    return requiredRoles.some((role) => userRoles.includes(role));
  }
}
