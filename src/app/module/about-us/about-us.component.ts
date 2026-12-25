import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  TransferState,
  computed,
  inject,
  makeStateKey,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { I18n } from 'src/app/common/i18n/i18n.service';
import { isPlatformBrowser } from '@angular/common';
import { skip, Subscription, forkJoin, map } from 'rxjs';

import { categoryLabel } from 'src/app/common/helpers/poster-category.helper';
import { NewPostDetailService } from 'src/app/common/services/new-post-detail.service';
import { environment } from 'src/environments/environment';

interface AboutPosters {
  posters: { id: string; title: string; occasion: string; downloads: number; w: number; h: number }[];
  categories: { id: string; label: string }[];
}

/** Also looked for by server.ts, to tell a complete page from one without posters. */
const POSTERS = makeStateKey<AboutPosters>('about-posters');
const POSTERS_SHOWN = 4;
/** The server waits this long for the API, then sends the page without posters. */
const SERVER_WAIT_MS = 1500;

@Component({
  selector: 'app-about-us',
  templateUrl: './about-us.component.html',
  styleUrls: ['./about-us.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutUsComponent implements OnInit, OnDestroy {
  private readonly i18n = inject(I18n);
  private readonly posts = inject(NewPostDetailService);
  private readonly transferState = inject(TransferState);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private sub?: Subscription;

  /** The page is complete without them, so a failure shows nothing. */
  readonly shown = signal<AboutPosters | null>(null);
  readonly preview = `${environment.MasterApi}/thumb-images/`;
  /** Opens a chat with the first message already written. */
  readonly whatsapp = computed(
    () => 'https://wa.me/919429558759?text=' + encodeURIComponent(this.i18n.t('Hello, I would like to have a poster on PostNew.'))
  );

  constructor() {
    // Another state has other posters.
    toObservable(this.i18n.state)
      .pipe(skip(1), takeUntilDestroyed())
      .subscribe(() => {
        this.sub?.unsubscribe();
        this.sub = this.load().subscribe({ next: (data) => this.show(data), error: () => {} });
      });
  }

  ngOnInit(): void {
    if (this.isBrowser) {
      // Kept for the whole visit, so coming Back shows the page as it was.
      const kept = this.transferState.get(POSTERS, null);
      if (kept) this.shown.set(kept);
      else this.sub = this.load().subscribe({ next: (data) => this.show(data), error: () => {} });
      return;
    }
    // Angular sends the page once this timer has run or is cleared.
    const giveUp = setTimeout(() => this.sub?.unsubscribe(), SERVER_WAIT_MS);
    this.sub = this.load().subscribe({
      next: (data) => {
        this.show(data);
        clearTimeout(giveUp);
      },
      error: () => clearTimeout(giveUp),
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  private show(data: AboutPosters | null): void {
    this.shown.set(data);
    if (data) this.transferState.set(POSTERS, data);
  }

  /** The most downloaded poster of each occasion, so the row shows a range of them. */
  private load() {
    return forkJoin([
      this.posts.getMinimalPosts({
        page: 1,
        limit: 50,
        sortBy: 'download_counter',
        order: 'desc',
        published: true,
        info_show: true,
        state: this.i18n.state(),
      }),
      this.posts.getPosterCategories(this.i18n.state()),
    ]).pipe(
      map(([{ posts }, categories]): AboutPosters | null => {
        const best = new Map<string, AboutPosters['posters'][number]>();
        for (const p of posts) {
          if (!p.category || best.has(p.category.id) || best.size === POSTERS_SHOWN) continue;
          best.set(p.category.id, {
            id: p.id,
            title: (p.title || '').trim(),
            occasion: categoryLabel(p.category.name),
            downloads: p.download_counter ?? 0,
            w: Number(p.w) || 1,
            h: Number(p.h) || 1,
          });
        }
        if (!best.size) return null;
        return {
          posters: [...best.values()],
          categories: categories.map((c) => ({ id: c.id, label: categoryLabel(c.name) })),
        };
      })
    );
  }
}
