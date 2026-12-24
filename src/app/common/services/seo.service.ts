import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { Meta } from '@angular/platform-browser';
import { ActivatedRoute, Router, NavigationEnd } from '@angular/router';
import { filter, map } from 'rxjs/operators';

@Injectable({
  providedIn: 'root',
})
export class SEOService {
  constructor(
    private titleService: Title,
    private metaService: Meta,
    private router: Router,
    private activatedRoute: ActivatedRoute,
    @Inject(PLATFORM_ID) private platformId: Object,
    @Inject(DOCUMENT) private document: Document
  ) { }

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
        if (isPlatformBrowser(this.platformId)) {
          this.updateTitle(data['title']);
          this.updateMetaTags(data);
        } else {
          // If server-side, you can set up your meta tags here.
          this.updateTitle(data['title']);
          this.updateMetaTags(data);
        }
      });
  }

  updateTitle(title: string) {
    if (title) {
      this.titleService.setTitle(title);
    }
  }

  updateMetaTags(data: any) {
    this.updateCanonical(data['canonical']);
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

  /** The page's one address for Google and link previews. Pages that don't name one have none. */
  private updateCanonical(url?: string) {
    this.document.querySelector('link[rel="canonical"]')?.remove();
    this.metaService.removeTag('property="og:url"');
    if (!url) return;
    const link = this.document.createElement('link');
    link.setAttribute('rel', 'canonical');
    link.setAttribute('href', url);
    this.document.head.appendChild(link);
    this.metaService.updateTag({ property: 'og:url', content: url });
  }
}
