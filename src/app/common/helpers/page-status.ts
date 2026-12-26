import { InjectionToken } from '@angular/core';

/** The HTTP status of the page being made. A page that isn't there sets 404, so Google doesn't list it. */
export interface PageStatus {
  code: number;
}

/** Given by the web server; there is none in the browser. */
export const PAGE_STATUS = new InjectionToken<PageStatus>('PAGE_STATUS');
