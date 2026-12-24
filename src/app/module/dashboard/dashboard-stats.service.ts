import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Apollo, gql } from 'apollo-angular';
import { Observable, of } from 'rxjs';
import { catchError, map, shareReplay } from 'rxjs/operators';

const MASTER_DATA = gql`
  query DashboardMasterData {
    getDistrictStats { activeDistrictLength }
    getTalukaStats { activeTalukas }
    getVillageStats { activeVillages }
  }
`;
const TEMPLATES = gql`
  query DashboardTemplates { getTotalElectionPostLength }
`;
const POSTERS = gql`
  query DashboardPosters { getTotalPostLength }
`;
const CATEGORIES = gql`
  query DashboardCategories {
    getPostCategoryStats { activePostCategoryLength }
    getPostSubcategoryStats { activeSubcategories }
  }
`;
const TRACKING = gql`
  query DashboardTracking { getAllTrackedPosters { total_downloads } }
`;

type Part = [number, string, string];

/**
 * One short line of live counts for some dashboard cards, keyed by the section's
 * menu link. A count that fails to load is simply left off the card.
 */
@Injectable({ providedIn: 'root' })
export class DashboardStatsService {
  private cache = new Map<string, Observable<string | null>>();

  constructor(private apollo: Apollo, @Inject(PLATFORM_ID) private platformId: object) {}

  /** Forget the counts, so the next look asks the server again (each visit to the page). */
  reset(): void {
    this.cache.clear();
  }

  statFor(link: string): Observable<string | null> {
    // Counts are for the signed-in browser only, never the server render.
    if (!isPlatformBrowser(this.platformId)) return of(null);
    let stat = this.cache.get(link);
    if (!stat) {
      const source = this.load(link);
      if (!source) return of(null);
      stat = source.pipe(
        catchError(() => of(null)),
        shareReplay({ bufferSize: 1, refCount: false })
      );
      this.cache.set(link, stat);
    }
    return stat;
  }

  private load(link: string): Observable<string | null> | null {
    switch (link) {
      case '/view':
        return this.ask<any>(MASTER_DATA).pipe(
          map((d) =>
            line([
              [d.getDistrictStats.activeDistrictLength, 'district', 'districts'],
              [d.getTalukaStats.activeTalukas, 'taluka', 'talukas'],
              [d.getVillageStats.activeVillages, 'village', 'villages'],
            ])
          )
        );
      case '/election':
        return this.ask<any>(TEMPLATES).pipe(
          map((d) => line([[d.getTotalElectionPostLength, 'template', 'templates']]))
        );
      case '/images':
        return this.ask<any>(POSTERS).pipe(
          map((d) => line([[d.getTotalPostLength, 'poster', 'posters']]))
        );
      case '/post-management':
        return this.ask<any>(CATEGORIES).pipe(
          map((d) =>
            line([
              [d.getPostCategoryStats.activePostCategoryLength, 'category', 'categories'],
              [d.getPostSubcategoryStats.activeSubcategories, 'subcategory', 'subcategories'],
            ])
          )
        );
      case '/track':
        return this.ask<any>(TRACKING).pipe(
          map((d) => {
            const posters: { total_downloads: number }[] = (d.getAllTrackedPosters || []).filter(Boolean);
            const downloads = posters.reduce((sum, p) => sum + (p.total_downloads || 0), 0);
            return line([
              [posters.length, 'tracked poster', 'tracked posters'],
              [downloads, 'form submission', 'form submissions'],
            ]);
          })
        );
      default:
        return null;
    }
  }

  private ask<T>(query: any): Observable<T> {
    return this.apollo
      .query<T>({ query, fetchPolicy: 'network-only' })
      .pipe(map((r) => r.data));
  }
}

/** "33 districts · 251 talukas", with Indian digit grouping. */
function line(parts: Part[]): string | null {
  if (parts.some(([n]) => typeof n !== 'number')) return null;
  return parts
    .map(([n, one, many]) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`)
    .join(' · ');
}
