import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  Injector,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  TransferState,
  afterNextRender,
  computed,
  inject,
  makeStateKey,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { toObservable } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, Params, Router } from '@angular/router';
import { Observable, Subject, Subscription, catchError, debounceTime, forkJoin, map, of, skip, timeout } from 'rxjs';

import { categoryLabel, categoryPage } from 'src/app/common/helpers/poster-category.helper';
import { PAGE_STATUS } from 'src/app/common/helpers/page-status';
import { I18n } from 'src/app/common/i18n/i18n.service';
import { SEOService } from 'src/app/common/services/seo.service';
import { NewPostDetailService } from 'src/app/common/services/new-post-detail.service';
import { MinimalPost } from 'src/app/graphql/types/post-detail.types';
import { environment } from 'src/environments/environment';

/** As its route names it. */
const LIST_ADDRESS = 'https://www.postnew.in/latest';
/** Posters fetched at a time. */
const PAGE_SIZE = 24;
/** Taller posters are drawn narrower, so one of them doesn't stretch its whole row. */
const TALLEST = 1.4;
/** Where the list is kept for when the visitor comes back to it. */
const KEEP_KEY = 'latest-posters';
const KEEP_FOR_MS = 30 * 60 * 1000;

/** Old links may carry limit and order, which no longer apply. A new search or filter starts at page 1. */
const OLD_PARAMS: Params = { page: null, limit: null, order: null };

interface Card {
  id: string;
  title: string;
  downloads: number;
  w: number;
  h: number;
  /** Width within its column, in percent. */
  width: number;
}

interface Category {
  id: string;
  label: string;
}

/** The first posters, put into the page by the server. */
interface FirstPage {
  key: string;
  cards: Card[];
  total: number;
  categories: Category[];
}

const FIRST_PAGE = makeStateKey<FirstPage>('latest-first-page');
/** The server waits this long for the API, then sends the page with placeholders. */
const SERVER_WAIT_MS = 1500;

interface KeptList {
  key: string;
  at: number;
  y: number;
  page: number;
  total: number;
  cards: Card[];
}

@Component({
  selector: 'app-latest',
  templateUrl: './latest.component.html',
  styleUrl: './latest.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LatestComponent implements OnInit, OnDestroy {
  private readonly i18n = inject(I18n);
  private readonly seo = inject(SEOService);
  private readonly posts = inject(NewPostDetailService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly status = inject(PAGE_STATUS, { optional: true });
  private readonly transferState = inject(TransferState);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly cards = signal<Card[]>([]);
  readonly total = signal(0);
  readonly search = signal('');
  /** Text in the search box. The address follows it, and only Back or a link changes it. */
  readonly boxText = signal('');
  readonly category = signal('');
  readonly popular = signal(false);
  readonly categories = signal<Category[]>([]);
  /** The chosen category's name, once the list of them is there. */
  private readonly categoryName = computed(() => this.categories().find((c) => c.id === this.category())?.label ?? '');
  readonly heading = computed(() => {
    const name = this.categoryName();
    return name ? this.i18n.t(categoryPage(name).heading, { name: this.i18n.t(name) }) : this.i18n.t('Make a poster with your name and photo');
  });
  /** The list on screen is about to be replaced by a new search or filter. */
  readonly replacing = signal(false);
  readonly filtered = computed(() => !!(this.search() || this.category()));
  readonly state = signal<'loading' | 'ready' | 'failed'>('loading');
  /** Links for Google, and for visitors whose scripts didn't load, open the list further on: ?page=2. */
  readonly firstPage = signal(1);
  private readonly skipped = computed(() => (this.firstPage() - 1) * PAGE_SIZE);
  readonly hasMore = computed(() => this.skipped() + this.cards().length < this.total());
  readonly noPicture = signal<ReadonlySet<string>>(new Set());
  readonly placeholders = Array.from({ length: 10 }, (_, i) => i);

  private readonly stateChanged = toObservable(this.i18n.state).pipe(skip(1));
  private stateSub?: Subscription;
  private askedFor = '';
  private readonly typed = new Subject<string>();
  private typedSub?: Subscription;
  private categoriesSub?: Subscription;
  private page = 0;
  private scrollY = 0;
  private routeSub?: Subscription;
  private listSub?: Subscription;

  ngOnInit(): void {
    if (!this.isBrowser) {
      this.readAddress(this.route.snapshot.queryParamMap);
      this.loadOnServer();
      return;
    }
    const sent = this.transferState.get(FIRST_PAGE, null);
    this.transferState.remove(FIRST_PAGE);
    if (sent?.categories.length) this.showCategories(sent.categories);
    else this.categoriesSub = this.loadCategories().subscribe((list) => this.showCategories(list));
    this.typedSub = this.typed.pipe(debounceTime(400)).subscribe((text) => this.find(text));
    let comingBack = this.isComingBack();
    let first = true;
    this.routeSub = this.route.queryParamMap.subscribe((params) => {
      this.readAddress(params);
      if (first) this.keepEarlyTyping();
      if (comingBack && this.restore()) {
        // The list the visitor left is back.
      } else if (first && sent?.key === this.listKey()) this.showFirstPage(sent);
      else this.startList();
      comingBack = first = false;
    });
    // Another state has other posters, and maybe other categories.
    this.stateSub = this.stateChanged.subscribe(() => {
      this.categoriesSub?.unsubscribe();
      this.categoriesSub = this.loadCategories().subscribe((list) => this.showCategories(list));
      if (this.category()) this.show({ category: null });
      else this.startList();
    });
    // Pictures that failed before the scripts were ready told nobody.
    afterNextRender(
      () =>
        this.host.nativeElement.querySelectorAll<HTMLImageElement>('.lp-poster img').forEach((img) => {
          if (img.complete && !img.naturalWidth && img.currentSrc) img.dispatchEvent(new Event('error'));
        }),
      { injector: this.injector }
    );
  }

  ngOnDestroy(): void {
    this.keep();
    this.seo.describe(null);
    this.routeSub?.unsubscribe();
    this.typedSub?.unsubscribe();
    this.stateSub?.unsubscribe();
    this.categoriesSub?.unsubscribe();
    this.listSub?.unsubscribe();
    // The next page starts at its top, not at this list's scroll position.
    if (this.isBrowser) window.scrollTo(0, 0);
  }

  @HostListener('window:pagehide')
  keep(): void {
    if (!this.isBrowser || !this.cards().length || this.replacing()) return;
    const list: KeptList = {
      key: this.listKey(),
      at: Date.now(),
      y: this.scrollY,
      page: this.page,
      total: this.total(),
      cards: this.cards(),
    };
    try {
      sessionStorage.setItem(KEEP_KEY, JSON.stringify(list));
    } catch {
      // Storage is off or full: coming back starts at the top.
    }
  }

  @HostListener('window:scroll')
  onScroll(): void {
    this.scrollY = window.scrollY;
  }

  loadMore(): void {
    this.state.set('loading');
    this.listSub?.unsubscribe();
    this.listSub = this.askForPage(this.page + 1)
      .pipe(timeout(30000))
      .subscribe({
        next: ({ posts, pagination }) => {
          const before = this.replacing() ? [] : this.cards();
          this.replacing.set(false);
          const known = new Set(before.map((c) => c.id));
          const added = posts.filter((p) => !known.has(p.id)).map(toCard);
          this.page++;
          this.cards.set([...before, ...added]);
          // An empty answer ends the list, whatever total it reports.
          this.total.set(posts.length ? pagination.totalPosts : this.skipped() + before.length);
          this.state.set('ready');
          if (before.length && added.length) this.focusCard(before.length);
        },
        error: () => {
          if (this.replacing()) this.cards.set([]);
          this.replacing.set(false);
          this.state.set('failed');
        },
      });
  }

  /** The next posters as a page of their own, for Google and for opening in a new tab. */
  moreUrl(): string {
    const wanted = new URLSearchParams();
    if (this.search()) wanted.set('search', this.search());
    if (this.category()) wanted.set('category', this.category());
    if (this.popular()) wanted.set('sortBy', 'download_counter');
    wanted.set('page', String(this.page + 1));
    return this.i18n.inLink(`/latest?${wanted}`);
  }

  /** A plain click adds them to this list instead. */
  onMore(event: MouseEvent): void {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    if (this.state() !== 'loading') this.loadMore();
  }

  private askForPage(page: number) {
    return this.posts.getMinimalPosts({
      page,
      limit: PAGE_SIZE,
      search: this.search(),
      loose: true,
      category_id: this.category() || null,
      sortBy: this.popular() ? 'download_counter' : 'created_at',
      order: 'desc',
      published: true,
      info_show: true,
      state: this.i18n.state(),
    });
  }

  /** The filter buttons, or none if they can't be loaded: the page works without them. */
  private loadCategories(): Observable<Category[]> {
    return this.posts.getPosterCategories(this.i18n.state()).pipe(
      map((list) => list.map((c) => ({ id: c.id, label: categoryLabel(c.name) }))),
      catchError(() => of([]))
    );
  }

  /** Puts the first posters into the page itself, so they show before the scripts have loaded. */
  private loadOnServer(): void {
    // Angular sends the page once this timer has run or is cleared. Without an
    // answer it holds placeholders, and the browser asks again.
    const giveUp = setTimeout(() => this.listSub?.unsubscribe(), SERVER_WAIT_MS);
    this.listSub = forkJoin([this.askForPage(this.firstPage()), this.loadCategories()]).subscribe({
      next: ([{ posts, pagination }, categories]) => {
        const page = { key: this.listKey(), cards: posts.map(toCard), total: pagination.totalPosts, categories };
        this.showCategories(categories);
        this.showFirstPage(page);
        this.transferState.set(FIRST_PAGE, page);
        if (!posts.length && !this.search() && (this.firstPage() > 1 || this.category()) && this.status) this.status.code = 404;
        clearTimeout(giveUp);
      },
      error: () => clearTimeout(giveUp),
    });
  }

  private showCategories(list: Category[]): void {
    this.categories.set(list);
    this.describe();
  }

  /** A category is a page of its own for Google. */
  private describe(): void {
    const name = this.categoryName();
    if (!name) return this.seo.describe(null);
    this.seo.describe({
      route: LIST_ADDRESS,
      address: `${LIST_ADDRESS}?category=${this.category()}`,
      texts: () => ({
        title: `${this.i18n.t('{title}: add a name and photo', { title: this.heading() })} | PostNew`,
        description: this.i18n.t(categoryPage(name).description),
      }),
    });
  }

  private showFirstPage(page: FirstPage): void {
    this.cards.set(page.cards);
    this.total.set(page.total);
    this.page = this.firstPage();
    this.state.set('ready');
  }

  /** Keeps what was typed into the server's page before the scripts were ready. */
  private keepEarlyTyping(): void {
    const early = this.host.nativeElement.querySelector<HTMLInputElement>('.lp-search input')?.value;
    if (early && early.trim() !== this.search()) this.onType(early);
  }

  onType(text: string): void {
    this.boxText.set(text);
    this.typed.next(text);
  }

  /** Enter or the keyboard's search key: search now and put the keyboard away. */
  onSearch(event: Event, box: HTMLInputElement): void {
    event.preventDefault();
    this.find(box.value);
    box.blur();
  }

  /** A category's address. Links, so they also work before the scripts are ready. */
  filter(category: string | null): Params {
    return { ...OLD_PARAMS, category };
  }

  show(change: Params): void {
    this.go(change, false);
  }

  private find(text: string): void {
    const search = text.trim();
    if (search === this.search()) return;
    this.askedFor = search;
    // Letters typed one after another are one step for the Back button.
    this.go({ search: search || null }, !!(search && this.search()));
  }

  /** The address holds the search and filters, so Back, reload and shared links keep them. */
  private go(change: Params, replaceUrl: boolean): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { ...OLD_PARAMS, ...change },
      queryParamsHandling: 'merge',
      replaceUrl,
    });
  }

  previewUrl(id: string, width: 320 | 480): string {
    return `${environment.MasterApi}/thumb-images/${id}?w=${width}`;
  }

  previewSet(id: string): string {
    return `${this.previewUrl(id, 320)} 320w, ${this.previewUrl(id, 480)} 480w`;
  }

  onPictureError(id: string): void {
    this.noPicture.update((ids) => new Set(ids).add(id));
  }

  private startList(): void {
    this.replacing.set(this.cards().length > 0);
    this.page = this.firstPage() - 1;
    this.loadMore();
  }

  private readAddress(params: ParamMap): void {
    this.search.set((params.get('search') ?? '').trim());
    if (this.search() !== this.askedFor) {
      this.askedFor = this.search();
      this.boxText.set(this.search());
    }
    this.category.set(/^\d+$/.test(params.get('category') ?? '') ? params.get('category')! : '');
    const page = params.get('page') ?? '';
    // Beside a limit it is an old link's page, of another size.
    this.firstPage.set(/^[1-9]\d{0,3}$/.test(page) && !params.has('limit') ? Number(page) : 1);
    this.popular.set(params.get('sortBy') === 'download_counter');
    this.describe();
  }

  private listKey(): string {
    return JSON.stringify([this.i18n.state(), this.search(), this.category(), this.popular(), this.firstPage()]);
  }

  private isComingBack(): boolean {
    if (this.router.getCurrentNavigation()?.trigger === 'popstate') return true;
    if (this.router.navigated) return false;
    // The first page of a fresh document: reached with Back, or typed and followed?
    const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    return entry?.type === 'back_forward';
  }

  /** Puts back the list and scroll position the visitor left. */
  private restore(): boolean {
    let list: KeptList;
    try {
      list = JSON.parse(sessionStorage.getItem(KEEP_KEY) || 'null');
    } catch {
      return false;
    }
    if (!list?.cards?.length || list.key !== this.listKey() || Date.now() - list.at > KEEP_FOR_MS) return false;
    this.listSub?.unsubscribe();
    this.cards.set(list.cards);
    this.total.set(list.total);
    this.page = list.page;
    this.state.set('ready');
    this.scrollY = list.y;
    afterNextRender(() => window.scrollTo(0, list.y), { injector: this.injector });
    return true;
  }

  /** After "more posters", the keyboard and screen reader go on from the first new one. */
  private focusCard(index: number): void {
    afterNextRender(
      () => this.host.nativeElement.querySelectorAll<HTMLElement>('.lp-card')[index]?.focus({ preventScroll: true }),
      { injector: this.injector }
    );
  }
}

function toCard(post: MinimalPost): Card {
  const w = Number(post.w) || 1;
  const h = Number(post.h) || 1;
  return {
    id: post.id,
    title: (post.title || '').trim(),
    downloads: post.download_counter ?? 0,
    w,
    h,
    width: Math.min(100, Math.round((TALLEST * 100 * w) / h)),
  };
}
