// src/app/images/image-list/image-list.component.ts
import {
  Component,
  OnInit,
  OnDestroy,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
} from '@angular/core';
import { ActivatedRoute, Router, UrlTree, NavigationExtras } from '@angular/router';
import { BehaviorSubject, Observable, Subject, combineLatest, of } from 'rxjs';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  filter,
  map,
  shareReplay,
  startWith,
  switchMap,
  take,
  takeUntil,
  tap,
} from 'rxjs/operators';
import { AuthenticationService } from 'src/app/common/services/authentication.service';
import { RoleService } from 'src/app/common/services/role.service';
import { NewPostDetailService } from 'src/app/common/services/new-post-detail.service';
import { PostDetailService } from 'src/app/common/services/post-detail.service';
import { IndianState, StatesService } from 'src/app/common/services/states.service';
import { CategoryService } from 'src/app/common/services/category.service';
import {
  MinimalPost,
  MinimalPostListResponse,
  Pagination,
} from 'src/app/graphql/types/post-detail.types';
import { environment } from 'src/environments/environment';
import { I18n } from 'src/app/common/i18n/i18n.service';
import { placeName } from 'src/app/common/helpers/place.helper';

type SortBy = 'created_at' | 'title' | 'download_counter';

interface ListParams {
  page: number;
  limit: number;
  search: string;
  sortBy: SortBy;
  order: 'asc' | 'desc';
  category: string;
  state: string;
}

const PAGE_SIZES = [12, 24, 48];
const SORTS: SortBy[] = ['created_at', 'title', 'download_counter'];

@Component({
  selector: 'app-image-list',
  templateUrl: './image-list.component.html',
  styleUrls: ['./image-list.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImageListComponent implements OnInit, OnDestroy {
  public readonly pageSizes = PAGE_SIZES;
  /** Placeholder cards shown while a page loads. */
  public readonly skeletons = Array.from({ length: 12 });
  public imgUrl = `${environment.MasterApi}/thumb-images/`;

  // Bound to the filter controls; the URL is the source of truth.
  public search = '';
  public sortBy: SortBy = 'created_at';
  public order: 'asc' | 'desc' = 'desc';
  public category = '';
  /** A state's id, or 'all' for posters made for all states. */
  public state = '';
  public limit = PAGE_SIZES[0];
  public currentPage = 1;

  posts$!: Observable<MinimalPost[]>;
  pagination$!: Observable<Pagination>;
  loading$!: Observable<boolean>;
  failed$!: Observable<boolean>;
  isAdmin$!: Observable<boolean>;
  categories$ = this.categorySvc.getCategories().pipe(
    catchError(() => of([])),
    shareReplay(1)
  );

  states: IndianState[] = [];

  /** Thumbnails that failed to load, shown as a placeholder instead. */
  public missingThumbs = new Set<string>();
  /** Thumbnails that have loaded, so their placeholder shimmer can go. */
  public loadedThumbs = new Set<string>();

  private reload$ = new BehaviorSubject<void>(undefined);
  private searchInput$ = new Subject<string>();
  private destroy$ = new Subject<void>();

  /** Admins: last 30 days of opened / made / saved per poster. */
  public funnel: Record<string, { opened: number; made: number; saved: number }> = {};

  constructor(
    private funnelSvc: PostDetailService,
    private route: ActivatedRoute,
    private router: Router,
    private postSvc: NewPostDetailService,
    private categorySvc: CategoryService,
    private statesSvc: StatesService,
    private authSvc: AuthenticationService,
    private roleSvc: RoleService,
    private cdr: ChangeDetectorRef,
    readonly i18n: I18n
  ) {}

  readonly placeName = placeName;

  /** Which state a poster is for, when that needs saying: with one state, only "All states" does. */
  stateLabel(post: MinimalPost): string {
    if (!post.state_id) return this.i18n.t('All states');
    const state = this.states.length > 1 && this.states.find((s) => s.id === post.state_id);
    return state ? placeName(state, this.i18n.lang()) : '';
  }

  ngOnInit(): void {
    this.statesSvc.states().pipe(catchError(() => of([])), takeUntil(this.destroy$)).subscribe((states) => {
      this.states = states;
      this.cdr.markForCheck();
    });
    this.isAdmin$ = this.authSvc.user$.pipe(
      switchMap((u) =>
        u
          ? this.roleSvc.getRoleById(u.role_id).pipe(
              map((r) => ['owner', 'administrator'].includes(r?.code.toLowerCase() ?? '')),
              catchError(() => of(false))
            )
          : of(false)
      ),
      shareReplay({ bufferSize: 1, refCount: true }),
      takeUntil(this.destroy$)
    );
    this.isAdmin$
      .pipe(
        filter(Boolean),
        take(1),
        switchMap(() => this.funnelSvc.funnelTotals(30).pipe(catchError(() => of(null)))),
        takeUntil(this.destroy$)
      )
      .subscribe((r) => {
        this.funnel = r?.totals || {};
        this.cdr.markForCheck();
      });

    const params$ = this.route.queryParams.pipe(
      map((p): ListParams => {
        const limit = +p['limit'];
        return {
          page: Math.max(1, +p['page'] || 1),
          limit: PAGE_SIZES.includes(limit) ? limit : PAGE_SIZES[0],
          search: p['search'] || '',
          sortBy: SORTS.includes(p['sortBy']) ? p['sortBy'] : 'created_at',
          order: p['order'] === 'asc' ? 'asc' : 'desc',
          category: p['category'] || '',
          state: /^(\d+|all)$/.test(p['state']) ? p['state'] : '',
        };
      }),
      tap((p) => {
        this.currentPage = p.page;
        this.limit = p.limit;
        this.search = p.search;
        this.sortBy = p.sortBy;
        this.order = p.order;
        this.category = p.category;
        this.state = p.state;
      }),
      shareReplay({ bufferSize: 1, refCount: true }),
      takeUntil(this.destroy$)
    );

    const result$ = combineLatest([params$, this.reload$]).pipe(
      switchMap(([p]) =>
        this.postSvc
          .getMinimalPosts({
            page: p.page,
            limit: p.limit,
            search: p.search,
            sortBy: p.sortBy,
            order: p.order,
            category_id: p.category || undefined,
            state_id: p.state || undefined,
          })
          .pipe(
            map((resp: MinimalPostListResponse) => ({ resp, error: false })),
            catchError(() => of({ resp: null as MinimalPostListResponse | null, error: true })),
            startWith(null)
          )
      ),
      tap(() => this.cdr.markForCheck()),
      shareReplay({ bufferSize: 1, refCount: true })
    );

    this.loading$ = result$.pipe(map((r) => r === null));
    this.failed$ = result$.pipe(map((r) => !!r?.error));
    this.posts$ = result$.pipe(
      map((r) => r?.resp?.posts ?? []),
      startWith([] as MinimalPost[])
    );
    this.pagination$ = result$.pipe(
      map((r) => r?.resp?.pagination ?? null),
      map((pg) => pg as Pagination)
    );

    // Search a moment after typing stops, not on every key.
    this.searchInput$
      .pipe(debounceTime(350), map((s) => s.trim()), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe((s) => {
        this.search = s;
        this.applyFilters();
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** Load the same page again (after an error); navigating to the same URL would not. */
  retry(): void {
    this.reload$.next();
  }

  onSearchInput(value: string): void {
    this.searchInput$.next(value);
  }

  clearSearch(): void {
    this.search = '';
    this.searchInput$.next('');
    this.applyFilters();
  }

  /** Search, sort or category changed: always reload from page 1, even when already on page 1. */
  applyFilters(): void {
    this.currentPage = 1;
    this.updateUrl();
  }

  resetFilters(): void {
    this.search = '';
    this.category = '';
    this.state = '';
    this.sortBy = 'created_at';
    this.order = 'desc';
    this.applyFilters();
  }

  get hasFilters(): boolean {
    return !!this.search || !!this.category || !!this.state;
  }

  changePage(page: number): void {
    if (page && page !== this.currentPage) {
      this.currentPage = page;
      this.updateUrl();
    }
  }

  changePageSize(limit: number): void {
    if (PAGE_SIZES.includes(limit) && limit !== this.limit) {
      this.limit = limit;
      this.currentPage = 1;
      this.updateUrl();
    }
  }

  private updateUrl(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        page: this.currentPage,
        limit: this.limit,
        search: this.search || null,
        sortBy: this.sortBy,
        order: this.order,
        category: this.category || null,
        state: this.state || null,
      },
      queryParamsHandling: 'merge',
    });
  }

  navigateToEdit(postId: string): void {
    const extras: NavigationExtras = { queryParams: { img: postId } };
    const tree: UrlTree = this.router.createUrlTree(['/images/post-generate'], extras);
    window.open(this.router.serializeUrl(tree), '_blank');
  }

  onThumbLoad(id: string): void {
    this.loadedThumbs.add(id);
    this.cdr.markForCheck();
  }

  onThumbError(id: string): void {
    this.missingThumbs.add(id);
    this.cdr.markForCheck();
  }

  /** "Festival · Diwali", or null when the post has no category. */
  categoryLabel(post: MinimalPost): string | null {
    const c = post.category?.name?.trim();
    const s = post.subcategory?.name?.trim();
    if (!c && !s) return null;
    return [c, s].filter(Boolean).join(' · ');
  }

  /** First letters of the title, for the placeholder of a missing thumbnail. */
  initials(title: string | null | undefined): string {
    const t = (title || '').trim();
    return t ? Array.from(t)[0] : '?';
  }

  trackById(_: number, post: MinimalPost): string {
    return post.id;
  }
}
