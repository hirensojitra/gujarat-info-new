import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { Subject, Subscription, forkJoin, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { PageEvent } from '@angular/material/paginator';
import { Sort } from '@angular/material/sort';
import {
  TRACK_CONTACT_STATUSES,
  TrackAssignee,
  TrackContact,
  TrackContactFilter,
  TrackContactSort,
  TrackContactStatus,
  TrackFollowUpFilter,
  TrackSavedView,
  TrackService,
} from 'src/app/common/services/track.service';
import { ConfirmDialogService } from 'src/app/common/services/confirm-dialog.service';
import { ExportRow, exportExcel, printTable } from '../track-export';
import { DayStyle, I18n } from 'src/app/common/i18n/i18n.service';
import { ToastService } from 'src/app/common/services/toast.service';
import {
  fillTemplate,
  formatMobile,
  isDue,
  statusClass,
  statusLabel,
  telLink,
  whatsappLink,
  whatsappTemplate,
} from '../contact-utils';

interface PosterOption {
  id: string;
  title: string;
}

const SORTABLE: TrackContactSort[] = ['last_seen', 'first_seen', 'name', 'village', 'status', 'submissions', 'follow_up_at'];

/** The follow-up filter's choices, as its list shows them. */
const FOLLOW_UP_NAMES: Record<TrackFollowUpFilter, string> = {
  due: 'Due today or earlier',
  upcoming: 'Coming up',
  set: 'Has a follow-up',
  none: 'No follow-up',
};

@Component({
  selector: 'app-contact-list',
  templateUrl: './contact-list.component.html',
  styleUrls: ['./contact-list.component.scss'],
})
export class ContactListComponent implements OnInit, OnDestroy {
  readonly statuses = TRACK_CONTACT_STATUSES;
  readonly columns = ['select', 'name', 'village', 'status', 'tags', 'assigned', 'last_seen', 'follow_up_at', 'actions'];
  readonly formatMobile = formatMobile;
  readonly statusLabel = statusLabel;
  readonly statusClass = statusClass;
  readonly telLink = telLink;
  readonly isDue = isDue;

  contacts: TrackContact[] = [];
  total = 0;
  loading = true;
  errorMessage: string | null = null;

  // Filters, kept in the address so a view can be bookmarked or shared with a colleague.
  search = '';
  status: TrackContactStatus | '' = '';
  tag = '';
  posterId = '';
  village = '';
  from = '';
  to = '';
  assignedTo = '';
  followUp: TrackFollowUpFilter | '' = '';
  /** '' anyone, 'ok' can be contacted, 'out' opted out. */
  reach: '' | 'ok' | 'out' = '';
  page = 1;
  pageSize = 25;
  sortBy: TrackContactSort = 'last_seen';
  order: 'asc' | 'desc' = 'desc';

  showFilters = false;

  // Export and saved views.
  exporting: 'excel' | 'print' | null = null;
  views: TrackSavedView[] = [];
  viewName = '';
  savingView = false;
  showSaveView = false;

  tags: string[] = [];
  assignees: TrackAssignee[] = [];
  posters: PosterOption[] = [];
  dueCount = 0;
  /** Data deletion requests waiting on the Privacy page. */
  deletionCount = 0;

  // Bulk changes to the ticked contacts.
  selected = new Set<string>();
  bulkStatus: TrackContactStatus | '' = '';
  bulkAddTag = '';
  bulkRemoveTag = '';
  bulkAssign = '';
  applying = false;

  private search$ = new Subject<string>();
  private subs = new Subscription();
  private request = 0;

  constructor(
    private trackService: TrackService,
    private toast: ToastService,
    private route: ActivatedRoute,
    private router: Router,
    private confirmDialog: ConfirmDialogService,
    private i18n: I18n
  ) {}

  ngOnInit(): void {
    this.trackService.getDeletionRequestCount().subscribe({ next: (n) => (this.deletionCount = n), error: () => {} });
    this.subs.add(
      this.search$.pipe(debounceTime(350), distinctUntilChanged()).subscribe((term) => {
        this.search = term;
        this.applyFilters();
      })
    );
    this.subs.add(this.route.queryParams.subscribe((params) => this.readParams(params)));
    this.loadOptions();
    this.loadViews();
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  get filtersActive(): boolean {
    return !!(this.search || this.status || this.tag || this.posterId || this.village || this.from || this.to || this.assignedTo || this.followUp || this.reach);
  }

  /** How many filters besides search are on, for the phone's Filters button. */
  get moreFiltersActive(): number {
    return [this.status, this.tag, this.posterId, this.village, this.from || this.to, this.assignedTo, this.followUp, this.reach].filter(Boolean).length;
  }

  get allOnPageSelected(): boolean {
    return this.contacts.length > 0 && this.contacts.every((c) => this.selected.has(c.id));
  }

  private readParams(p: Params): void {
    this.search = p['q'] || '';
    this.status = TRACK_CONTACT_STATUSES.some((s) => s.code === p['status']) ? p['status'] : '';
    this.tag = p['tag'] || '';
    this.posterId = p['poster'] || '';
    this.village = p['village'] || '';
    this.from = /^\d{4}-\d{2}-\d{2}$/.test(p['from'] || '') ? p['from'] : '';
    this.to = /^\d{4}-\d{2}-\d{2}$/.test(p['to'] || '') ? p['to'] : '';
    this.assignedTo = p['assigned'] || '';
    this.followUp = ['due', 'upcoming', 'set', 'none'].includes(p['follow']) ? p['follow'] : '';
    this.reach = p['contact'] === 'ok' || p['contact'] === 'out' ? p['contact'] : '';
    this.page = Math.max(1, parseInt(p['page'], 10) || 1);
    this.pageSize = [10, 25, 50, 100].includes(+p['size']) ? +p['size'] : 25;
    this.sortBy = SORTABLE.includes(p['sort']) ? p['sort'] : 'last_seen';
    this.order = p['dir'] === 'asc' ? 'asc' : 'desc';
    this.load();
  }

  private writeParams(): void {
    const params: Params = {
      q: this.search || null,
      status: this.status || null,
      tag: this.tag || null,
      poster: this.posterId || null,
      village: this.village || null,
      from: this.from || null,
      to: this.to || null,
      assigned: this.assignedTo || null,
      follow: this.followUp || null,
      contact: this.reach || null,
      page: this.page > 1 ? this.page : null,
      size: this.pageSize !== 25 ? this.pageSize : null,
      sort: this.sortBy !== 'last_seen' ? this.sortBy : null,
      dir: this.order !== 'desc' ? this.order : null,
    };
    this.router.navigate([], { relativeTo: this.route, queryParams: params, replaceUrl: true });
  }

  private filter(): TrackContactFilter {
    const f: TrackContactFilter = {};
    if (this.search.trim()) f.search = this.search.trim();
    if (this.status) f.status = this.status;
    if (this.tag) f.tag = this.tag;
    if (this.posterId) f.posterId = this.posterId;
    if (this.village.trim()) f.village = this.village.trim();
    if (this.from) f.from = this.from;
    if (this.to) f.to = this.to;
    if (this.assignedTo) f.assignedTo = this.assignedTo;
    if (this.followUp) f.followUp = this.followUp;
    if (this.reach) f.optedOut = this.reach === 'out';
    return f;
  }

  load(): void {
    const request = ++this.request;
    this.loading = true;
    this.errorMessage = null;
    this.trackService.getContacts(this.filter(), this.page, this.pageSize, this.sortBy, this.order).subscribe({
      next: (res) => {
        if (request !== this.request) return; // a newer search is on its way
        this.contacts = res.items;
        this.total = res.total;
        this.loading = false;
        // Going past the last page (after deleting or filtering): step back.
        if (!res.items.length && res.total > 0 && this.page > 1) {
          this.page = Math.ceil(res.total / this.pageSize);
          this.writeParams();
        }
      },
      error: (err) => {
        if (request !== this.request) return;
        this.errorMessage = err?.message || 'Could not load contacts.';
        this.contacts = [];
        this.total = 0;
        this.loading = false;
      },
    });
  }

  /** Tags, assignees, posters and the due count for the filters. One failing does not stop the rest. */
  loadOptions(): void {
    forkJoin({
      tags: this.trackService.getContactTags().pipe(catchError(() => of([] as string[]))),
      assignees: this.trackService.getAssignees().pipe(catchError(() => of([] as TrackAssignee[]))),
      posters: this.trackService.getAllTrackedPosters().pipe(catchError(() => of([] as any[]))),
      due: this.trackService.getFollowUpsDue().pipe(catchError(() => of(0))),
    }).subscribe(({ tags, assignees, posters, due }) => {
      this.tags = tags;
      this.assignees = assignees;
      this.posters = (posters || [])
        .map((p: any) => ({ id: p.img_id, title: p.title || p.img_id }))
        .sort((a: PosterOption, b: PosterOption) => a.title.localeCompare(b.title));
      this.dueCount = due;
    });
  }

  onSearchInput(event: Event): void {
    this.search$.next((event.target as HTMLInputElement).value);
  }

  applyFilters(): void {
    this.page = 1;
    this.selected.clear();
    this.writeParams();
  }

  clearFilters(): void {
    this.search = '';
    this.status = '';
    this.tag = '';
    this.posterId = '';
    this.village = '';
    this.from = '';
    this.to = '';
    this.assignedTo = '';
    this.followUp = '';
    this.reach = '';
    this.search$.next('');
    this.applyFilters();
  }

  showDue(): void {
    this.clearFilters();
    this.followUp = 'due';
    this.sortBy = 'follow_up_at';
    this.order = 'asc';
    this.applyFilters();
  }

  onSort(sort: Sort): void {
    const column = sort.active === 'name' ? 'name' : (sort.active as TrackContactSort);
    if (!sort.direction || !SORTABLE.includes(column)) {
      this.sortBy = 'last_seen';
      this.order = 'desc';
    } else {
      this.sortBy = column;
      this.order = sort.direction;
    }
    this.page = 1;
    this.writeParams();
  }

  onPage(event: PageEvent): void {
    this.page = event.pageIndex + 1;
    this.pageSize = event.pageSize;
    this.writeParams();
  }

  toggle(id: string, checked: boolean): void {
    checked ? this.selected.add(id) : this.selected.delete(id);
  }

  toggleAll(checked: boolean): void {
    this.contacts.forEach((c) => (checked ? this.selected.add(c.id) : this.selected.delete(c.id)));
  }

  whatsapp(contact: TrackContact): string {
    return whatsappLink(contact.mobile, fillTemplate(whatsappTemplate(), contact));
  }

  applyBulk(): void {
    if (!this.selected.size || this.applying) return;
    const input: any = {};
    if (this.bulkStatus) input.status = this.bulkStatus;
    if (this.bulkAddTag.trim()) input.addTags = [this.bulkAddTag.trim()];
    if (this.bulkRemoveTag) input.removeTags = [this.bulkRemoveTag];
    if (this.bulkAssign) input.assigned_to = this.bulkAssign === 'none' ? '' : this.bulkAssign;
    if (!Object.keys(input).length) {
      this.toast.show('Choose a status, a tag or a person to assign first.', { class: 'bg-warning text-dark', delay: 4000 });
      return;
    }
    this.applying = true;
    this.trackService.bulkUpdate([...this.selected], input).subscribe({
      next: (count) => {
        this.applying = false;
        this.toast.show(this.i18n.t('{n} contact updated|{n} contacts updated', { n: count }), { class: 'bg-success text-light', delay: 3000 });
        this.selected.clear();
        this.bulkStatus = '';
        this.bulkAddTag = '';
        this.bulkRemoveTag = '';
        this.bulkAssign = '';
        this.load();
        this.loadOptions();
      },
      error: (err) => {
        this.applying = false;
        this.toast.show(err?.message || 'The contacts could not be updated.', { class: 'bg-danger text-light', delay: 5000 });
      },
    });
  }

  // ---- Export ----

  /** Every matching contact (not just this page) to Excel or the printer. */
  export(kind: 'excel' | 'print'): void {
    if (this.exporting || !this.total) return;
    this.exporting = kind;
    this.trackService.exportContacts(this.filter(), this.sortBy, this.order).subscribe({
      next: (list) => {
        this.exporting = null;
        const t = (text: string) => this.i18n.t(text);
        const day = (iso: string | null | undefined, style: DayStyle = 'day') => this.i18n.day(iso, style);
        const columns: [string, (c: TrackContact) => string | number][] = [
          [t('Name'), (c) => c.name || ''],
          [t('Mobile'), (c) => c.mobile],
          [t('Village'), (c) => c.village || ''],
          [t('Status'), (c) => t(statusLabel(c.status))],
          [t('Tags'), (c) => c.tags.join(', ')],
          [t('Assigned to'), (c) => c.assigned_name || ''],
          [t('Follow-up'), (c) => day(c.follow_up_at)],
          [t('Forms'), (c) => c.submissions],
          [t('Posters'), (c) => c.posters],
          [t('First seen'), (c) => day(c.first_seen, 'time')],
          [t('Last seen'), (c) => day(c.last_seen, 'time')],
          [t('Consent'), (c) => (c.opted_out ? t('Opted out') : c.consent_at ? day(c.consent_at) : t('Not recorded'))],
        ];
        const headers = columns.map(([name]) => name);
        const rows: ExportRow[] = list.map((c) => Object.fromEntries(columns.map(([name, value]) => [name, value(c)])));
        if (kind === 'excel') {
          exportExcel('Contacts ' + new Date().toISOString().slice(0, 10), headers, rows);
        } else {
          const about = [
            this.i18n.t('{n} person|{n} people', { n: rows.length }),
            ...this.describeFilters(),
            this.i18n.t('printed {date}', { date: day(new Date().toISOString(), 'time') }),
          ];
          printTable(t('Contacts'), about.join(' · '), headers, rows);
        }
        if (list.length < this.total) {
          this.toast.show(this.i18n.t('Only the first {n} of {total} were exported. Narrow the filters to get the rest.', { n: list.length, total: this.total }), { class: 'bg-warning text-dark', delay: 6000 });
        }
      },
      error: (err) => {
        this.exporting = null;
        this.toast.show(err?.message || 'The contacts could not be exported.', { class: 'bg-danger text-light', delay: 5000 });
      },
    });
  }

  /** "Status: Supporter", "Tag: Volunteer"... for the printout's heading. */
  private describeFilters(): string[] {
    const t = (text: string) => this.i18n.t(text);
    const parts: string[] = [];
    if (this.search) parts.push(`${t('Search')}: ${this.search}`);
    if (this.status) parts.push(`${t('Status')}: ${t(statusLabel(this.status))}`);
    if (this.tag) parts.push(`${t('Tag')}: ${this.tag}`);
    if (this.posterId) parts.push(`${t('Poster')}: ${this.posters.find((p) => p.id === this.posterId)?.title || this.posterId}`);
    if (this.village) parts.push(`${t('Village')}: ${this.village}`);
    if (this.from || this.to) parts.push(`${t('Filled in')}: ${this.i18n.day(this.from) || '…'} – ${this.i18n.day(this.to) || '…'}`);
    if (this.assignedTo) parts.push(`${t('Assigned to')}: ${this.assignedTo === 'none' ? t('Nobody') : this.assignees.find((a) => a.id === this.assignedTo)?.name || ''}`);
    if (this.followUp) parts.push(`${t('Follow-up')}: ${t(FOLLOW_UP_NAMES[this.followUp])}`);
    if (this.reach) parts.push(t(this.reach === 'out' ? 'Opted out' : 'Can be contacted'));
    return parts;
  }

  // ---- Saved views ----

  loadViews(): void {
    this.trackService.getSavedViews().subscribe({ next: (v) => (this.views = v), error: () => {} });
  }

  /** The address query of the filters on screen, without the page number. */
  private currentQuery(): string {
    const p = new URLSearchParams();
    const add = (k: string, v: string) => v && p.set(k, v);
    add('q', this.search.trim());
    add('status', this.status);
    add('tag', this.tag);
    add('poster', this.posterId);
    add('village', this.village.trim());
    add('from', this.from);
    add('to', this.to);
    add('assigned', this.assignedTo);
    add('follow', this.followUp);
    add('contact', this.reach);
    if (this.sortBy !== 'last_seen') add('sort', this.sortBy);
    if (this.order !== 'desc') add('dir', this.order);
    return p.toString();
  }

  /** The saved view whose filters are on screen now, if any. */
  get activeView(): TrackSavedView | undefined {
    const now = this.currentQuery();
    return now ? this.views.find((v) => v.query === now) : undefined;
  }

  openView(id: string): void {
    const view = this.views.find((v) => v.id === id);
    if (!view) return;
    const params: Record<string, string> = {};
    new URLSearchParams(view.query).forEach((v, k) => (params[k] = v));
    this.selected.clear();
    this.router.navigate([], { relativeTo: this.route, queryParams: params, replaceUrl: false });
  }

  saveView(): void {
    const name = this.viewName.trim();
    if (!name || this.savingView) return;
    this.savingView = true;
    this.trackService.saveView(name, this.currentQuery()).subscribe({
      next: (v) => {
        this.savingView = false;
        this.showSaveView = false;
        this.viewName = '';
        this.toast.show(this.i18n.t('Saved "{name}". Everyone with access to Contacts can use it.', { name: v.name }), { class: 'bg-success text-light', delay: 3500 });
        this.loadViews();
      },
      error: (err) => {
        this.savingView = false;
        this.toast.show(err?.message || 'The view could not be saved.', { class: 'bg-danger text-light', delay: 5000 });
      },
    });
  }

  async deleteView(view: TrackSavedView): Promise<void> {
    const ok = await this.confirmDialog.ask({
      title: 'Delete this saved view?',
      message: 'Only the saved filters go. No contacts are changed.',
      subject: view.name,
      confirmText: 'Delete',
      danger: true,
    });
    if (!ok) return;
    this.trackService.deleteView(view.id).subscribe({
      next: () => this.loadViews(),
      error: (err) => this.toast.show(err?.message || 'The view could not be deleted.', { class: 'bg-danger text-light', delay: 5000 }),
    });
  }

  trackById(_: number, c: TrackContact): string {
    return c.id;
  }
}
