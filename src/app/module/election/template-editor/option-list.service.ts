import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, map, shareReplay } from 'rxjs/operators';
import { currentApiUrl } from 'src/app/common/helpers/api-url.helper';
import { SKIP_GLOBAL_LOADER } from 'src/app/common/interceptor/http-loader.interceptor';

/**
 * Option lists (talukas, villages, ...) used by a template's select layers.
 * Provided by the template editor, so the editor and every layer panel share one
 * request per address, and the lists are dropped when the editor closes.
 */
@Injectable()
export class OptionListService {
  private cache = new Map<string, Observable<any[] | null>>();

  constructor(private http: HttpClient) {}

  list$(apiUrl: string): Observable<any[] | null> {
    let list$ = this.cache.get(apiUrl);
    if (!list$) {
      list$ = this.http
        .get<any>(currentApiUrl(apiUrl), {
          // Lists load behind the editor; don't cover the page with the loader.
          context: new HttpContext().set(SKIP_GLOBAL_LOADER, true),
        })
        .pipe(
          map((res) => res?.['data'] || res),
          catchError(() => {
            this.cache.delete(apiUrl); // try again next time
            return of(null);
          }),
          shareReplay(1)
        );
      this.cache.set(apiUrl, list$);
    }
    return list$;
  }
}
