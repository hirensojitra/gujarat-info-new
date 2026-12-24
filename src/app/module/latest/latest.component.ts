import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  Injector,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { Subscription, timeout } from 'rxjs';

import { NewPostDetailService } from 'src/app/common/services/new-post-detail.service';
import { MinimalPost } from 'src/app/graphql/types/post-detail.types';
import { environment } from 'src/environments/environment';

/** Posters fetched at a time. */
const PAGE_SIZE = 24;
/** Taller posters are drawn narrower, so one of them doesn't stretch its whole row. */
const TALLEST = 1.4;
/** Where the list is kept for when the visitor comes back to it. */
const KEEP_KEY = 'latest-posters';
const KEEP_FOR_MS = 30 * 60 * 1000;

interface Card {
  id: string;
  title: string;
  downloads: number;
  w: number;
  h: number;
  /** Width within its column, in percent. */
  width: number;
}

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
  private readonly posts = inject(NewPostDetailService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly cards = signal<Card[]>([]);
  readonly total = signal(0);
  readonly search = signal('');
  readonly state = signal<'loading' | 'ready' | 'failed'>('loading');
  readonly hasMore = computed(() => this.cards().length < this.total());
  readonly noPicture = signal<ReadonlySet<string>>(new Set());
  readonly placeholders = Array.from({ length: 10 }, (_, i) => i);

  private sortBy = 'created_at';
  private order = 'desc';
  private page = 0;
  private scrollY = 0;
  private routeSub?: Subscription;
  private listSub?: Subscription;

  ngOnInit(): void {
    // The server sends the page with placeholders; the browser fills the list.
    if (!this.isBrowser) return;
    let comingBack = this.isComingBack();
    this.routeSub = this.route.queryParamMap.subscribe((params) => {
      this.readAddress(params);
      if (!(comingBack && this.restore())) this.startList();
      comingBack = false;
    });
  }

  ngOnDestroy(): void {
    this.keep();
    this.routeSub?.unsubscribe();
    this.listSub?.unsubscribe();
    // The next page starts at its top, not at this list's scroll position.
    if (this.isBrowser) window.scrollTo(0, 0);
  }

  @HostListener('window:pagehide')
  keep(): void {
    if (!this.isBrowser || !this.cards().length) return;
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
    this.listSub = this.posts
      .getMinimalPosts({
        page: this.page + 1,
        limit: PAGE_SIZE,
        search: this.search(),
        sortBy: this.sortBy,
        order: this.order,
        published: true,
        info_show: true,
      })
      .pipe(timeout(30000))
      .subscribe({
        next: ({ posts, pagination }) => {
          const before = this.cards();
          const known = new Set(before.map((c) => c.id));
          const added = posts.filter((p) => !known.has(p.id)).map(toCard);
          this.page++;
          this.cards.set([...before, ...added]);
          // An empty answer ends the list, whatever total it reports.
          this.total.set(posts.length ? pagination.totalPosts : before.length);
          this.state.set('ready');
          if (before.length && added.length) this.focusCard(before.length);
        },
        error: () => this.state.set('failed'),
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
    this.cards.set([]);
    this.total.set(0);
    this.page = 0;
    this.loadMore();
  }

  /** Old links may carry search and order. Their page and limit no longer apply. */
  private readAddress(params: ParamMap): void {
    this.search.set((params.get('search') ?? '').trim());
    this.sortBy = params.get('sortBy') || 'created_at';
    this.order = params.get('order') || 'desc';
  }

  private listKey(): string {
    return JSON.stringify([this.search(), this.sortBy, this.order]);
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
