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

type Part = [number, string];

/** A number and its English text for the `t` pipe, one | many. */
export interface DashboardCount {
  n: number;
  text: string;
}

/** A card's counts, or `failed` when the server did not give them. */
export interface DashboardStat {
  counts?: DashboardCount[];
  failed?: boolean;
}

/**
 * One short line of live counts for some dashboard cards, keyed by the section's
 * menu link. A count that fails to load says so, and can be asked for again.
 */
@Injectable({ providedIn: 'root' })
export class DashboardStatsService {
  private cache = new Map<string, Observable<DashboardStat>>();

  constructor(private apollo: Apollo, @Inject(PLATFORM_ID) private platformId: object) {}

  /** Forget the counts, so the next look asks the server again (each visit to the page). */
  reset(): void {
    this.cache.clear();
  }

  statFor(link: string): Observable<DashboardStat> {
    // Counts are for the signed-in browser only, never the server render.
    if (!isPlatformBrowser(this.platformId)) return of({});
    let stat = this.cache.get(link);
    if (!stat) {
      const source = this.load(link);
      if (!source) return of({});
      stat = source.pipe(
        map((counts): DashboardStat => (counts ? { counts } : { failed: true })),
        catchError(() => of<DashboardStat>({ failed: true })),
        shareReplay({ bufferSize: 1, refCount: false })
      );
      this.cache.set(link, stat);
    }
    return stat;
  }

  private load(link: string): Observable<DashboardCount[] | null> | null {
    switch (link) {
      case '/view':
        return this.ask<any>(MASTER_DATA).pipe(
          map((d) =>
            line([
              [d.getDistrictStats.activeDistrictLength, '{n} district|{n} districts'],
              [d.getTalukaStats.activeTalukas, '{n} taluka|{n} talukas'],
              [d.getVillageStats.activeVillages, '{n} village|{n} villages'],
            ])
          )
        );
      case '/election':
        return this.ask<any>(TEMPLATES).pipe(
          map((d) => line([[d.getTotalElectionPostLength, '{n} template|{n} templates']]))
        );
      case '/images':
        return this.ask<any>(POSTERS).pipe(
          map((d) => line([[d.getTotalPostLength, '{n} poster|{n} posters']]))
        );
      case '/post-management':
        return this.ask<any>(CATEGORIES).pipe(
          map((d) =>
            line([
              [d.getPostCategoryStats.activePostCategoryLength, '{n} category|{n} categories'],
              [d.getPostSubcategoryStats.activeSubcategories, '{n} subcategory|{n} subcategories'],
            ])
          )
        );
      case '/track':
        return this.ask<any>(TRACKING).pipe(
          map((d) => {
            const posters: { total_downloads: number }[] = (d.getAllTrackedPosters || []).filter(Boolean);
            const downloads = posters.reduce((sum, p) => sum + (p.total_downloads || 0), 0);
            return line([
              [posters.length, '{n} poster|{n} posters'],
              [downloads, '{n} form|{n} forms'],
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

/** The counts to show, or null when one of them is missing. */
function line(parts: Part[]): DashboardCount[] | null {
  return parts.some(([n]) => typeof n !== 'number') ? null : parts.map(([n, text]) => ({ n, text }));
}
