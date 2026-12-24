import { Component, OnDestroy, OnInit } from '@angular/core';
import { Observable, Subscription, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import {
  ADMIN_MENU,
  MenuItem,
  filterMenuByRole,
} from 'src/app/common/component/admin-header/admin-menu';
import { AuthenticationService } from 'src/app/common/services/authentication.service';
import { RoleService } from 'src/app/common/services/role.service';
import { DashboardStatsService } from './dashboard-stats.service';

export interface DashboardLink {
  label: string;
  link: string;
}

export interface DashboardCard extends DashboardLink {
  icon: string;
  description?: string;
  /** Live counts for the section, such as "5 templates"; null when there are none. */
  stat$: Observable<string | null>;
  /** The section's pages; listed on the card when there is more than one. */
  pages: DashboardLink[];
}

/** One line for the sections that are a single page, so the card says what is there. */
const DESCRIPTIONS: Record<string, string> = {
  '/track': 'Poster tracking analytics',
  '/img-upload': 'Mobile back cover skin editor',
  '/img': 'Image folders',
  '/user-img': "Users' image folders",
  '/frame-management': 'Poster frames',
  '/settings/image-manager': 'Your uploaded images',
};

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit, OnDestroy {
  firstName = '';
  cards: DashboardCard[] = [];
  loaded = false;

  private sub?: Subscription;

  constructor(
    private authService: AuthenticationService,
    private roleService: RoleService,
    private stats: DashboardStatsService
  ) {}

  ngOnInit(): void {
    this.stats.reset();
    // Same role lookup as the header, so the cards match the sidebar menu.
    this.sub = this.authService.user$
      .pipe(
        switchMap((user) => {
          if (!user) return of({ user, roles: [] as string[] });
          return this.roleService.getRoles().pipe(
            map((roles) => {
              const role = roles.find((r) => r.id === user.role_id);
              return { user, roles: role ? [role.code] : [] };
            }),
            catchError(() => of({ user, roles: [] as string[] }))
          );
        })
      )
      .subscribe(({ user, roles }) => {
        this.firstName = (user?.firstname || '').trim();
        this.cards = filterMenuByRole(ADMIN_MENU, roles)
          .filter((section) => toPath(section.link) !== '/dashboard')
          .map((section) => toCard(section, this.stats.statFor(toPath(section.link))));
        this.loaded = true;
      });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  trackByLink(_: number, item: DashboardLink): string {
    return item.link;
  }
}

/** Menu links are written with and without a leading slash. */
function toPath(link?: string): string {
  return link ? '/' + link.replace(/^\/+/, '') : '';
}

function toCard(section: MenuItem, stat$: Observable<string | null>): DashboardCard {
  const pages = (section.subItems || [])
    .filter((page) => page.link)
    .map((page) => ({ label: page.label, link: toPath(page.link) }));
  const link = toPath(section.link);
  return {
    label: section.label,
    icon: section.icon || 'fa-circle-o',
    // Not every section has a page of its own, so open its first page.
    link: pages[0]?.link || link,
    description: DESCRIPTIONS[link],
    stat$,
    pages,
  };
}
