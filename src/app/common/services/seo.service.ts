import { Injectable, Inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { Meta } from '@angular/platform-browser';
import { ActivatedRoute, Router, NavigationEnd } from '@angular/router';
import { filter, map } from 'rxjs/operators';
import { I18n } from '../i18n/i18n.service';
import { LANGUAGES } from '../i18n/languages';
import { addressIn } from '../helpers/sitemap';

@Injectable({
  providedIn: 'root',
})
export class SEOService {
  constructor(
    private titleService: Title,
    private metaService: Meta,
    private router: Router,
    private activatedRoute: ActivatedRoute,
    @Inject(DOCUMENT) private document: Document,
    private i18n: I18n
  ) {
    // A page that has since set its own title (a poster) keeps it.
    this.i18n.changed.subscribe(() => {
      if (this.shown && this.titleService.getTitle() === this.shownTitle) this.show(this.shown);
    });
  }

  /** What the current page's route says about itself, in English. */
  private shown: any;
  private shownTitle = '';

  initSEO() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        map(() => {
          let route = this.activatedRoute;
          while (route.firstChild) {
            route = route.firstChild;
          }
          return route.snapshot.data;
        })
      )
      .subscribe((data) => {
        this.show(data);
      });
  }

  private show(data: any) {
    this.shown = data;
    const text = (value?: string) => (value ? this.i18n.t(value) : value);
    const told = { ...data, title: text(data['title']), description: text(data['description']) };
    this.updateTitle(told.title);
    this.updateMetaTags(told);
    this.shownTitle = this.titleService.getTitle();
  }

  updateTitle(title: string) {
    if (title) {
      this.titleService.setTitle(title);
    }
  }

  updateMetaTags(data: any) {
    this.updateCanonical(data['paged'] ? this.withPage(data['canonical']) : data['canonical']);
    if (data['title']) {
      this.metaService.updateTag({ property: 'og:title', content: data['title'] });
    }
    if (data['description']) {
      this.metaService.updateTag({ name: 'description', content: data['description'] });
      this.metaService.updateTag({ property: 'og:description', content: data['description'] });
    }
    if (data['keywords']) {
      this.metaService.updateTag({ name: 'keywords', content: data['keywords'] });
    }
    if (data['robots']) {
      this.metaService.updateTag({ name: 'robots', content: data['robots'] });
    }
    if (data['image']) {
      this.metaService.updateTag({ property: 'og:image', content: data['image'] });
      this.metaService.updateTag({ property: 'twitter:image', content: data['image'] });
    }
  }

  /** Page 2 and on of a list hold other posters, so each is a page of its own. */
  private withPage(url: string): string {
    const { page, lang, ...others } = this.router.parseUrl(this.router.url).queryParams;
    return /^[1-9]\d{0,3}$/.test(page) && page !== '1' && !Object.keys(others).length ? `${url}?page=${page}` : url;
  }

  /** The page's one address for Google and link previews. Pages that don't name one have none. */
  updateCanonical(url?: string) {
    this.document.querySelector('link[rel="canonical"]')?.remove();
    this.document.querySelectorAll('link[rel="alternate"][hreflang]').forEach((link) => link.remove());
    this.metaService.removeTag('property="og:url"');
    this.metaService.updateTag({ property: 'og:locale', content: `${this.i18n.lang()}_IN` });
    if (!url) return;
    const add = (rel: string, href: string, hreflang?: string) => {
      const link = this.document.createElement('link');
      link.setAttribute('rel', rel);
      if (hreflang) link.setAttribute('hreflang', hreflang);
      link.setAttribute('href', href);
      this.document.head.appendChild(link);
    };
    const own = addressIn(url, this.i18n.lang());
    add('canonical', own);
    // The same page in each language, so Google can show people theirs.
    LANGUAGES.forEach(({ code }) => add('alternate', addressIn(url, code), code));
    add('alternate', url, 'x-default');
    this.metaService.updateTag({ property: 'og:url', content: own });
  }
}
