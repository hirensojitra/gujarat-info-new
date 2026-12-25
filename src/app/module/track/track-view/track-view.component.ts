import { Component, ElementRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, of } from 'rxjs';
import { I18n } from 'src/app/common/i18n/i18n.service';
import { ConfirmDialogService } from 'src/app/common/services/confirm-dialog.service';
import { ToastService } from 'src/app/common/services/toast.service';
import { TrackedPoster, TrackForm, TrackInsights, TrackService } from 'src/app/common/services/track.service';
import { environment } from 'src/environments/environment';
import { fillTemplate, formatMobile, telLink, whatsappLink, whatsappTemplate } from '../contact-utils';
import { exportExcel, printTable } from '../track-export';

type FormSort = 'newest' | 'oldest' | 'name';

/** One saved form, ready to show. */
interface FormRow extends TrackForm {
  /** Milliseconds; 0 when the date is missing. */
  at: number;
  answers: { label: string; value: string }[];
  text: string;
}

const PAGE_SIZE = 20;
const SORTS: { code: FormSort; label: string }[] = [
  { code: 'newest', label: 'Newest first' },
  { code: 'oldest', label: 'Oldest first' },
  { code: 'name', label: 'Person’s name' },
];

function answersOf(data: TrackForm['value_data']): { label: string; value: string }[] {
  let values: unknown = data;
  if (typeof values === 'string') {
    try {
      values = JSON.parse(values);
    } catch {
      values = {};
    }
  }
  return Object.entries((values || {}) as Record<string, unknown>).map(([label, value]) => ({ label, value: String(value ?? '') }));
}

/** One poster: how it is doing, and the forms people filled in for it. */
@Component({
  selector: 'app-track-view',
  templateUrl: './track-view.component.html',
  styleUrl: './track-view.component.scss',
})
export class TrackViewComponent {
  private readonly trackService = inject(TrackService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly i18n = inject(I18n);

  readonly id = inject(ActivatedRoute).snapshot.paramMap.get('imgParam') || '';
  readonly thumb = `${environment.MasterApi}/thumb-images/${this.id}`;
  readonly sorts = SORTS;
  readonly formatMobile = formatMobile;
  readonly telLink = telLink;

  readonly rows = signal<FormRow[]>([]);
  readonly loading = signal(true);
  readonly problem = signal('');
  readonly poster = signal<TrackedPoster | null>(null);
  readonly insights = signal<TrackInsights | null>(null);
  readonly noPicture = signal(false);
  readonly deleting = signal(false);
  readonly title = computed(() => this.poster()?.title || this.id);

  readonly search = signal('');
  readonly from = signal('');
  readonly to = signal('');
  readonly sort = signal<FormSort>('newest');
  readonly page = signal(1);
  /** On phones the dates and the order are behind a button. */
  readonly moreFilters = signal(false);
  readonly open = signal<ReadonlySet<string>>(new Set());

  readonly filtered = computed(() => !!(this.search().trim() || this.from() || this.to()));
  /** The rows after the search, dates and order; the exports use the same ones. */
  readonly found = computed(() => {
    const term = this.search().trim().toLowerCase();
    // The date boxes are days in this browser's time.
    const start = this.from() ? new Date(this.from() + 'T00:00:00').getTime() : -Infinity;
    const end = this.to() ? new Date(this.to() + 'T23:59:59.999').getTime() : Infinity;
    const rows = this.rows().filter((r) => (!term || r.text.includes(term)) && r.at >= start && r.at <= end);
    const sort = this.sort();
    if (sort === 'newest') return rows;
    if (sort === 'oldest') return rows.reverse();
    // People without a name go last.
    return rows.sort((a, b) => Number(!a.name) - Number(!b.name) || (a.name || '').localeCompare(b.name || ''));
  });
  readonly pages = computed(() => Math.max(1, Math.ceil(this.found().length / PAGE_SIZE)));
  readonly shown = computed(() => this.found().slice((this.page() - 1) * PAGE_SIZE, this.page() * PAGE_SIZE));

  /** The last 30 days, as columns. */
  readonly busiest = computed(() => Math.max(0, ...(this.insights()?.days || []).map((d) => d.submissions)));
  readonly day = signal<TrackInsights['days'][number] | null>(null);
  readonly topVillages = computed(() => (this.insights()?.top_villages || []).slice(0, 5));

  constructor() {
    this.load();
    // The rest of the page does not wait for these, nor fail with them.
    this.trackService.getAllTrackedPosters().pipe(catchError(() => of([]))).subscribe((list) => {
      this.poster.set((list || []).find((p) => p.img_id === this.id) || null);
    });
    this.trackService.getInsights(undefined, undefined, this.id).pipe(catchError(() => of(null))).subscribe((d) => this.insights.set(d));
  }

  load(): void {
    this.loading.set(true);
    this.problem.set('');
    this.trackService.getTrackData(this.id).subscribe({
      next: (forms) => {
        this.rows.set((forms || []).map((f) => this.toRow(f)).sort((a, b) => b.at - a.at));
        this.loading.set(false);
      },
      error: (err) => {
        this.problem.set(err?.message || 'Could not load the tracking data.');
        this.loading.set(false);
      },
    });
  }

  private toRow(f: TrackForm): FormRow {
    const answers = answersOf(f.value_data);
    // "98765 43210" and "9876543210" both find the number.
    const text = [...answers.map((a) => a.value), f.mobile, formatMobile(f.mobile)].join('\n').toLowerCase();
    return { ...f, answers, text, at: (f.timestamp && new Date(f.timestamp).getTime()) || 0 };
  }

  // ---- Search, dates, order, pages ----

  set(box: 'search' | 'from' | 'to' | 'sort', value: string): void {
    (this[box] as { set(v: string): void }).set(value);
    this.page.set(1);
  }

  clear(): void {
    for (const box of ['search', 'from', 'to'] as const) this.set(box, '');
  }

  go(page: number): void {
    this.page.set(page);
    this.host.querySelector('#tv-forms')?.scrollIntoView();
  }

  toggle(id: string): void {
    this.open.update((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  whatsapp(row: FormRow): string {
    return whatsappLink(row.mobile!, fillTemplate(whatsappTemplate(), row, this.poster()?.title));
  }

  // ---- Excel and print ----

  /** The date column, then every answer that appears in any form: forms can change over time. */
  private exportTable(): { headers: string[]; rows: Record<string, string>[] } {
    const date = this.i18n.t('Submitted');
    const headers = [date];
    for (const row of this.rows()) for (const a of row.answers) if (!headers.includes(a.label)) headers.push(a.label);
    const rows = this.found().map((row) => {
      const out: Record<string, string> = Object.fromEntries(headers.map((h) => [h, '']));
      for (const a of row.answers) out[a.label] = a.value;
      // Last, so an answer with the same name can't hide the date.
      out[date] = row.at ? this.i18n.day(row.at, 'time') : '';
      return out;
    });
    return { headers, rows };
  }

  excel(): void {
    const { headers, rows } = this.exportTable();
    // Named by the poster id: some browsers refuse Gujarati letters in file names.
    exportExcel(`poster-${this.id}-${new Date().toISOString().slice(0, 10)}`, headers, rows);
    this.logExport('excel', rows.length);
  }

  /** Print, or "Save as PDF" from the print window: the browser shows Gujarati correctly. */
  print(): void {
    const { headers, rows } = this.exportTable();
    const t = this.i18n;
    const about = [
      t.t('{n} form|{n} forms', { n: rows.length }),
      this.search().trim() && `${t.t('Search')}: ${this.search().trim()}`,
      (this.from() || this.to()) && `${t.t('Filled in')}: ${t.day(this.from()) || '…'} – ${t.day(this.to()) || '…'}`,
      t.t('printed {date}', { date: t.day(new Date(), 'time') }),
    ];
    this.logExport('print', rows.length);
    printTable(this.title(), about.filter(Boolean).join(' · '), headers, rows);
  }

  /** Every export goes in the activity log; a failure to log never blocks the file. */
  private logExport(kind: 'excel' | 'print', rows: number): void {
    this.trackService.logExport(this.id, kind, rows).subscribe({ error: () => {} });
  }

  // ---- Delete ----

  async deleteForms(): Promise<void> {
    if (this.deleting()) return;
    const ok = await this.confirmDialog.ask({
      title: 'Delete tracking data?',
      message: this.i18n.t(
        '{n} form saved for this poster will be removed for good. The poster itself is not affected.|All {n} forms saved for this poster will be removed for good. The poster itself is not affected.',
        { n: this.rows().length }
      ),
      subject: this.title(),
    });
    if (!ok) return;
    this.deleting.set(true);
    this.trackService.deleteTrackData(this.id).subscribe({
      next: (message) => {
        this.toast.show(message, { class: 'bg-success', title: 'Deleted' });
        this.router.navigate(['/track']);
      },
      error: (err) => {
        this.deleting.set(false);
        this.toast.show(err?.message || 'Failed to delete tracking data', { class: 'bg-danger', title: 'Error' });
      },
    });
  }
}
