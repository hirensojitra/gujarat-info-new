import { Injectable, inject } from '@angular/core';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { I18n } from './i18n.service';

/** The words of Material's page counter ("Items per page", "1 – 10 of 45") in the reader's language. */
@Injectable()
export class PaginatorTexts extends MatPaginatorIntl {
  private readonly i18n = inject(I18n);

  constructor() {
    super();
    this.read();
    // Provided once per module and kept as long as the app, so it never needs to stop listening.
    this.i18n.changed.subscribe(() => {
      this.read();
      this.changes.next();
    });
  }

  override getRangeLabel = (page: number, pageSize: number, length: number): string => {
    const first = page * pageSize;
    if (!length || !pageSize) return this.i18n.t('0 of {total}', { total: length });
    const last = Math.min(first + pageSize, length);
    return this.i18n.t('{from} – {to} of {total}', { from: first + 1, to: last, total: length });
  };

  private read(): void {
    this.itemsPerPageLabel = this.i18n.t('Items per page:');
    this.nextPageLabel = this.i18n.t('Next page');
    this.previousPageLabel = this.i18n.t('Previous page');
    this.firstPageLabel = this.i18n.t('First page');
    this.lastPageLabel = this.i18n.t('Last page');
  }
}
