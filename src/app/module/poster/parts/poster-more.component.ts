import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, PLATFORM_ID, TransferState, inject, input, makeStateKey, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Subscription } from 'rxjs';
import { I18n } from 'src/app/common/i18n/i18n.service';
import { I18nModule } from 'src/app/common/i18n/i18n.module';
import { NewPostDetailService, SimilarPosters } from 'src/app/common/services/new-post-detail.service';
import { environment } from 'src/environments/environment';

const SIMILAR = makeStateKey<SimilarPosters>('similar-posters');
/** The server waits this long for the API, then sends the page without them; the browser asks again. */
const SERVER_WAIT_MS = 1500;

/** Other posters for the same occasion, below the form. Links open a fresh page. */
@Component({
  selector: 'app-poster-more',
  standalone: true,
  imports: [I18nModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (similar(); as s) {
      <section aria-labelledby="similar">
        <h2 id="similar">{{ 'Similar posters' | t }}</h2>
        <ul>
          @for (p of s.posters; track p.id) {
            <li>
              <a [attr.href]="link('/poster/' + p.id)" [attr.aria-labelledby]="'more-' + p.id">
                <img [src]="picture + p.id + '?w=320'" [alt]="p.title" loading="lazy" decoding="async" [attr.width]="p.w" [attr.height]="p.h">
                <span [id]="'more-' + p.id">{{ p.title }}</span>
              </a>
            </li>
          }
        </ul>
        <a class="all" [attr.href]="link(s.categoryId ? '/latest?category=' + s.categoryId : '/latest')">{{ 'See all posters' | t }}</a>
      </section>
    }
  `,
  styles: `
    section { width: 100%; max-width: 1320px; margin-inline: auto; padding: 24px 20px; }
    h2 { margin: 0 0 16px; font: 700 22px/1.2 'Anek Gujarati', 'Anek Devanagari', 'Hind Vadodara', sans-serif; }
    ul { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 12px; margin: 0; padding: 0; list-style: none; }
    li, li a { display: grid; grid-row: span 2; grid-template-rows: subgrid; row-gap: 8px; }
    li a { color: inherit; font-size: 16px; font-weight: 600; line-height: 1.4; text-decoration: none; }
    /* Whole posters, their feet in line; a very tall one is cut at the foot. */
    img { display: block; align-self: end; width: 100%; height: auto; max-height: 320px; border-radius: 6px; background: #dbe0ec; object-fit: cover; object-position: top; }
    span { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
    .all { display: inline-flex; align-items: center; min-height: 44px; margin-top: 12px; font-weight: 600; }
    a:focus-visible { outline: 3px solid currentColor; outline-offset: 4px; border-radius: 6px; }
    @media (max-width: 991.98px) { :host { background: #fff; color: #1e2333; } section { border-top: 1px solid #c5cad8; } }
    @media (min-width: 576px) { ul { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    @media (min-width: 992px) { section { padding: 24px 32px; } ul { grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 20px; } .all { color: #fff; } }
  `,
})
export class PosterMoreComponent implements OnInit, OnDestroy {
  readonly posterId = input.required<string>();
  readonly similar = signal<SimilarPosters | null>(null);
  readonly picture = `${environment.MasterApi}/thumb-images/`;

  private readonly posts = inject(NewPostDetailService);
  private readonly i18n = inject(I18n);
  private readonly kept = inject(TransferState);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private sub?: Subscription;

  ngOnInit(): void {
    const sent = this.isBrowser ? this.kept.get(SIMILAR, null) : null;
    if (sent) {
      this.kept.remove(SIMILAR);
      this.similar.set(sent);
      return;
    }
    const giveUp = this.isBrowser ? undefined : setTimeout(() => this.sub?.unsubscribe(), SERVER_WAIT_MS);
    this.sub = this.posts.getSimilarPosters(this.posterId(), this.i18n.state()).subscribe({
      next: (found) => {
        clearTimeout(giveUp);
        if (!found?.posters.length) return;
        this.similar.set(found);
        if (!this.isBrowser) this.kept.set(SIMILAR, found);
      },
      // The poster works without them.
      error: () => clearTimeout(giveUp),
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  link(url: string): string {
    return this.i18n.inLink(url);
  }
}
