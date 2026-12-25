import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  HostListener,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BehaviorSubject, Observable, Subject, combineLatest, of } from 'rxjs';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  finalize,
  map,
  shareReplay,
  startWith,
  switchMap,
  takeUntil,
  tap,
} from 'rxjs/operators';
import { NewPostDetailService } from 'src/app/common/services/new-post-detail.service';
import { ToastService } from 'src/app/common/services/toast.service';
import {
  MinimalPost,
  MinimalPostListResponse,
  Pagination,
} from 'src/app/graphql/types/post-detail.types';
import { environment } from 'src/environments/environment';
import { I18n } from 'src/app/common/i18n/i18n.service';

type SortBy = 'deleted_at' | 'title' | 'download_counter';
type Action = 'restore' | 'delete';

interface ListParams {
  page: number;
  limit: number;
  search: string;
  sortBy: SortBy;
  order: 'asc' | 'desc';
}

const PAGE_SIZES = [12, 24, 48];
const SORTS: SortBy[] = ['deleted_at', 'title', 'download_counter'];

@Component({
  selector: 'app-image-deleted',
  templateUrl: './image-deleted.component.html',
  styleUrls: ['../image-list/image-list.component.scss', './image-deleted.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImageDeletedComponent implements OnInit, OnDestroy {
  public readonly pageSizes = PAGE_SIZES;
  public readonly skeletons = Array.from({ length: 12 });
  public imgUrl = `${environment.MasterApi}/thumb-images/`;

  public search = '';
  public sortBy: SortBy = 'deleted_at';
  public order: 'asc' | 'desc' = 'desc';
  public limit = PAGE_SIZES[0];
  public currentPage = 1;

  posts$!: Observable<MinimalPost[]>;
  pagination$!: Observable<Pagination | null>;
  loading$!: Observable<boolean>;
  failed$!: Observable<boolean>;

  public missingThumbs = new Set<string>();
  public loadedThumbs = new Set<string>();

  /** The post waiting for the user to confirm restore or delete. */
  public pending: { post: MinimalPost; action: Action } | null = null;
  /** True while the confirmed action is running. */
  public working = false;
  public actionError = '';

  private shownCount = 0;
  private reload$ = new BehaviorSubject<void>(undefined);
  private searchInput$ = new Subject<string>();
  private destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private postSvc: NewPostDetailService,
    private toast: ToastService,
    private cdr: ChangeDetectorRef,
    private i18n: I18n
  ) {}

  ngOnInit(): void {
    const params$ = this.route.queryParams.pipe(
      map((p): ListParams => {
        const limit = +p['limit'];
        return {
          page: Math.max(1, +p['page'] || 1),
          limit: PAGE_SIZES.includes(limit) ? limit : PAGE_SIZES[0],
          search: p['search'] || '',
          sortBy: SORTS.includes(p['sortBy']) ? p['sortBy'] : 'deleted_at',
          order: p['order'] === 'asc' ? 'asc' : 'desc',
        };
      }),
      tap((p) => {
        this.currentPage = p.page;
        this.limit = p.limit;
        this.search = p.search;
        this.sortBy = p.sortBy;
        this.order = p.order;
      })
    );

    const result$ = combineLatest([params$, this.reload$]).pipe(
      switchMap(([p]) =>
        this.postSvc
          .getAllSoftDeletedPosts({
            page: p.page,
            limit: p.limit,
            search: p.search,
            sortBy: p.sortBy,
            order: p.order,
          })
          .pipe(
            map((resp: MinimalPostListResponse) => ({ resp, error: false })),
            catchError(() => of({ resp: null as MinimalPostListResponse | null, error: true })),
            startWith(null)
          )
      ),
      tap((r) => {
        if (r?.resp) {
          this.shownCount = r.resp.posts.length;
          // The last post on a later page was restored or deleted: step back a page.
          if (!this.shownCount && this.currentPage > 1 && r.resp.pagination.totalPosts) {
            this.changePage(Math.max(1, Math.ceil(r.resp.pagination.totalPosts / this.limit)));
          }
        }
        this.cdr.markForCheck();
      }),
      shareReplay({ bufferSize: 1, refCount: true }),
      takeUntil(this.destroy$)
    );

    this.loading$ = result$.pipe(map((r) => r === null));
    this.failed$ = result$.pipe(map((r) => !!r?.error));
    this.posts$ = result$.pipe(
      map((r) => r?.resp?.posts ?? []),
      startWith([] as MinimalPost[])
    );
    this.pagination$ = result$.pipe(map((r) => r?.resp?.pagination ?? null));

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

  onSearchInput(value: string): void {
    this.searchInput$.next(value);
  }

  applyFilters(): void {
    this.currentPage = 1;
    this.updateUrl();
  }

  resetFilters(): void {
    this.search = '';
    this.searchInput$.next('');
    this.applyFilters();
  }

  retry(): void {
    this.reload$.next();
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
      },
      queryParamsHandling: 'merge',
    });
  }

  // ── Restore / delete forever ────────────────────────────────────────────

  ask(post: MinimalPost, action: Action): void {
    this.pending = { post, action };
    this.actionError = '';
    this.working = false;
  }

  cancel(): void {
    if (!this.working) this.pending = null;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.cancel();
  }

  confirm(): void {
    if (!this.pending || this.working) return;
    const { post, action } = this.pending;
    const title = post.title || post.id;
    const call$ =
      action === 'restore' ? this.postSvc.recoverPost(post.id) : this.postSvc.hardDeletePost(post.id);

    this.working = true;
    this.actionError = '';
    call$
      .pipe(
        finalize(() => {
          this.working = false;
          this.cdr.markForCheck();
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: () => {
          this.pending = null;
          this.toast.show(
            this.i18n.t(
              action === 'restore'
                ? '"{title}" is back in the post list as a draft. Publish it in the editor when it is ready.'
                : '"{title}" was deleted forever.',
              { title }
            ),
            { class: action === 'restore' ? 'bg-success' : 'bg-secondary' }
          );
          this.reload$.next();
        },
        error: (err) => {
          const msg = String(err?.message || '');
          this.actionError = /not authorized/i.test(msg)
            ? 'Only an administrator or owner can do this.'
            : action === 'restore'
            ? 'The post could not be restored. Try again.'
            : 'The post could not be deleted. Try again.';
        },
      });
  }

  // ── Card helpers ────────────────────────────────────────────────────────

  onThumbLoad(id: string): void {
    this.loadedThumbs.add(id);
    this.cdr.markForCheck();
  }

  onThumbError(id: string): void {
    this.missingThumbs.add(id);
    this.cdr.markForCheck();
  }

  categoryLabel(post: MinimalPost): string | null {
    const c = post.category?.name?.trim();
    const s = post.subcategory?.name?.trim();
    if (!c && !s) return null;
    return [c, s].filter(Boolean).join(' · ');
  }

  initials(title: string | null | undefined): string {
    const t = (title || '').trim();
    return t ? Array.from(t)[0] : '?';
  }

  /** "Deleted 3 days ago" style label. */
  /** The server sends dates as ISO text or as milliseconds in text form. */
  toDate(v: string | null | undefined): Date | null {
    if (!v) return null;
    const d = /^\d+$/.test(v) ? new Date(+v) : new Date(v);
    return isNaN(d.getTime()) ? null : d;
  }

  deletedLabel(v: string | null | undefined): string {
    const d = this.toDate(v);
    const t = (text: string, n: number) => this.i18n.t(text, { n });
    if (!d) return this.i18n.t('Deleted');
    const then = d.getTime();
    const mins = Math.round((Date.now() - then) / 60000);
    if (mins < 1) return this.i18n.t('Deleted just now');
    if (mins < 60) return t('Deleted {n} min ago', mins);
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return t('Deleted {n} h ago', hrs);
    const days = Math.round(hrs / 24);
    if (days < 31) return t('Deleted {n} day ago|Deleted {n} days ago', days);
    return this.i18n.t('Deleted {date}', { date: this.i18n.day(d) });
  }

  trackById(_: number, post: MinimalPost): string {
    return post.id;
  }
}
