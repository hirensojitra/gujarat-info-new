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

/** A card's counts, or `failed` when the server did not give them. */
export interface DashboardStat {
  text?: string;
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
        map((text): DashboardStat => (text === null ? { failed: true } : { text })),
        catchError(() => of<DashboardStat>({ failed: true })),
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
              [d.getDistrictStats.activeDistrictLength, 'જિલ્લા'],
              [d.getTalukaStats.activeTalukas, 'તાલુકા'],
              [d.getVillageStats.activeVillages, 'ગામ'],
            ])
          )
        );
      case '/election':
        return this.ask<any>(TEMPLATES).pipe(
          map((d) => line([[d.getTotalElectionPostLength, 'ટેમ્પલેટ']]))
        );
      case '/images':
        return this.ask<any>(POSTERS).pipe(
          map((d) => line([[d.getTotalPostLength, 'પોસ્ટર']]))
        );
      case '/post-management':
        return this.ask<any>(CATEGORIES).pipe(
          map((d) =>
            line([
              [d.getPostCategoryStats.activePostCategoryLength, 'વિભાગ'],
              [d.getPostSubcategoryStats.activeSubcategories, 'પેટા-વિભાગ'],
            ])
          )
        );
      case '/track':
        return this.ask<any>(TRACKING).pipe(
          map((d) => {
            const posters: { total_downloads: number }[] = (d.getAllTrackedPosters || []).filter(Boolean);
            const downloads = posters.reduce((sum, p) => sum + (p.total_downloads || 0), 0);
            return line([
              [posters.length, 'પોસ્ટર'],
              [downloads, 'ફોર્મ'],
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

/** "33 જિલ્લા, 251 તાલુકા", with Indian digit grouping. */
function line(parts: Part[]): string | null {
  if (parts.some(([n]) => typeof n !== 'number')) return null;
  return parts
    .map(([n, name]) => `${n.toLocaleString('en-IN')} ${name}`)
    .join(', ');
}
