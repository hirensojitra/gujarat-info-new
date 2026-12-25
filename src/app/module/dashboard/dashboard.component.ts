import { Component, OnDestroy, OnInit } from '@angular/core';
import { Observable, Subscription, combineLatest, of } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';
import {
  ADMIN_MENU,
  MENU_GROUPS,
  MenuItem,
  filterMenuByRole,
} from 'src/app/common/component/admin-header/admin-menu';
import { AuthenticationService } from 'src/app/common/services/authentication.service';
import { RoleService } from 'src/app/common/services/role.service';
import { DashboardStat, DashboardStatsService } from './dashboard-stats.service';

export interface DashboardLink {
  label: string;
  en?: string;
  link: string;
}

export interface DashboardCard extends DashboardLink {
  icon: string;
  /** Live counts for the section, such as "78 પોસ્ટર". */
  stat$: Observable<DashboardStat>;
  /** The section's pages; listed on the card when there is more than one. */
  pages: DashboardLink[];
}

export interface DashboardGroup {
  id: string;
  label: string;
  en: string;
  cards: DashboardCard[];
}

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit, OnDestroy {
  firstName = '';
  groups: DashboardGroup[] = [];
  state: 'loading' | 'ready' | 'failed' = 'loading';
  /** True when any count on the page could not be loaded. */
  statsFailed$: Observable<boolean> = of(false);

  private roles: string[] = [];
  private sub?: Subscription;

  constructor(
    private authService: AuthenticationService,
    private roleService: RoleService,
    private stats: DashboardStatsService
  ) {}

  ngOnInit(): void {
    // Same role lookup as the header, so the cards match the sidebar menu.
    this.sub = this.authService.user$
      .pipe(
        switchMap((user) =>
          user
            ? this.roleService.codesFor(user.role_id).pipe(map((roles) => ({ user, roles })))
            : of(null)
        )
      )
      .subscribe((found) => {
        if (!found) return; // signing in or out: the guard decides what is next
        this.firstName = (found.user.firstname || '').trim();
        if (!found.roles) {
          this.state = 'failed';
          return;
        }
        this.roles = found.roles;
        this.showCards();
        this.state = 'ready';
      });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  retryMenu(): void {
    this.state = 'loading';
    this.roleService.retry();
  }

  /** Build the cards, asking the server for fresh counts. */
  showCards(): void {
    this.stats.reset();
    const menu = filterMenuByRole(ADMIN_MENU, this.roles);
    this.groups = MENU_GROUPS.map((group) => ({
      ...group,
      cards: menu
        .filter((section) => section.group === group.id)
        .map((section) => toCard(section, this.stats.statFor(section.link || ''))),
    })).filter((group) => group.cards.length);
    this.statsFailed$ = combineLatest(
      this.groups.flatMap((group) => group.cards.map((card) => card.stat$))
    ).pipe(map((stats) => stats.some((stat) => stat.failed)));
  }

  trackByLink(_: number, item: DashboardLink): string {
    return item.link;
  }

  trackById(_: number, group: DashboardGroup): string {
    return group.id;
  }
}

function toCard(section: MenuItem, stat$: Observable<DashboardStat>): DashboardCard {
  const pages = (section.subItems || []).map(({ label, en, link }) => ({ label, en, link: link || '' }));
  return {
    label: section.label,
    en: section.en,
    icon: section.icon || 'fa-circle-o',
    // Not every section has a page of its own, so open its first page.
    link: pages[0]?.link || section.link || '',
    stat$,
    pages,
  };
}
