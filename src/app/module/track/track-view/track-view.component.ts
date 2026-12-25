import { Component, OnInit, ViewChild, AfterViewInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AuthenticationService } from 'src/app/common/services/authentication.service';
import { I18n } from 'src/app/common/i18n/i18n.service';
import { TrackService } from 'src/app/common/services/track.service';
import { UserPublicInfo } from 'src/app/graphql/types/login.types';
import { RoleService } from 'src/app/common/services/role.service';
import { Role } from 'src/app/graphql/types/role.types';
import { exportExcel, printTable } from '../track-export';
import { environment } from 'src/environments/environment';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';

/** Hidden per-row key holding the time in milliseconds, used for sorting by date. */
const TS_KEY = '__ts';
/** Hidden per-row key holding the contact id, for the link to the person. */
const CONTACT_KEY = '__contact';

@Component({
  selector: 'app-track-view',
  templateUrl: './track-view.component.html',
  styleUrls: ['./track-view.component.scss']
})
export class TrackViewComponent implements OnInit, AfterViewInit {
  imgParam: string | null = null;
  tableHeaders: string[] = [];
  /** The form's columns plus the link to the person. */
  displayedColumns: string[] = [];
  readonly contactKey = CONTACT_KEY;
  posterTitle: string | null = null;
  user: UserPublicInfo | null = null;
  roles: Role[] = [];
  userRole: string | null = null;
  thumbUrl = environment.MasterApi + '/thumb-images/';
  
  dataSource = new MatTableDataSource<any>([]);
  loading = true;
  errorMessage: string | null = null;

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private route: ActivatedRoute,
    private trackService: TrackService,
    private authService: AuthenticationService,
    private roleService: RoleService,
    private i18n: I18n
  ) { }

  ngOnInit(): void {
    this.imgParam = this.route.snapshot.paramMap.get('imgParam');
    this.user = this.authService.getUser();

    this.roleService.getRoles().subscribe(roles => {
      this.roles = roles;
      if (this.user) {
        const role = this.roles.find(r => r.id === this.user?.role_id);
        this.userRole = role ? role.code : null;
      }
    });

    this.loadData();
    // The poster's name for the heading.
    if (this.imgParam) {
      this.trackService.getSubmissions(this.imgParam, { limit: 1 }).subscribe({
        next: (page) => (this.posterTitle = page.items[0]?.title || null),
        error: () => {},
      });
    }
  }

  loadData(): void {
    if (!this.imgParam) {
      this.loading = false;
      this.errorMessage = 'No poster was given.';
      return;
    }
    this.loading = true;
    this.errorMessage = null;
    this.trackService.getTrackData(this.imgParam).subscribe({
      next: (data) => {
        const rows = (data || []).map((d: any) => {
          let valueData = d.value_data;
          if (typeof valueData === 'string') {
            try { valueData = JSON.parse(valueData); } catch { valueData = {}; }
          }
          const ts = this.parseTimestamp(d.timestamp);
          // "timestamp" goes last in the spread so a form field with that name can't hide the date
          return { ...(valueData || {}), timestamp: ts ? this.formatDate(ts) : '', [TS_KEY]: ts ? ts.getTime() : 0, [CONTACT_KEY]: d.contact_id || null };
        }).sort((a: any, b: any) => b[TS_KEY] - a[TS_KEY]);

        // Every field that appears in any row: forms can change over time.
        const headers: string[] = ['timestamp'];
        for (const row of rows) {
          for (const key of Object.keys(row)) {
            if (key !== TS_KEY && key !== CONTACT_KEY && !headers.includes(key)) headers.push(key);
          }
        }
        this.tableHeaders = headers;
        this.displayedColumns = [...headers, CONTACT_KEY];
        this.dataSource.data = rows;
        this.loading = false;
      },
      error: (err) => {
        console.error('Error loading tracking data', err);
        this.errorMessage = err?.message || 'Could not load the tracking data.';
        this.loading = false;
      },
    });
  }

  private parseTimestamp(value: any): Date | null {
    if (value === null || value === undefined || value === '') return null;
    // Older API versions sent milliseconds as text; newer ones send ISO dates.
    const asNumber = Number(value);
    const d = new Date(Number.isFinite(asNumber) ? asNumber : value);
    return isNaN(d.getTime()) ? null : d;
  }

  private formatDate(ts: Date): string {
    const day = String(ts.getDate()).padStart(2, '0');
    const month = String(ts.getMonth() + 1).padStart(2, '0');
    let hours = ts.getHours();
    const minutes = String(ts.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
    return `${day}/${month}/${ts.getFullYear()} ${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
  }

  /** Rows as they will be exported: every column, without the hidden sort key. */
  private exportRows(): Record<string, string>[] {
    const source = this.dataSource.sortData(this.dataSource.filteredData.slice(), this.sort);
    return source.map((row: any) =>
      Object.fromEntries(this.tableHeaders.map((h) => [this.label(h), row[h] ?? '']))
    );
  }

  private label(header: string): string {
    return header === 'timestamp' ? this.i18n.t('Submitted') : header;
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
    this.dataSource.filterPredicate = (row) => this.matches(row);
    // Sort the date column by the real time, not by its dd/mm/yyyy text.
    this.dataSource.sortingDataAccessor = (row: any, column: string) =>
      column === 'timestamp' ? row[TS_KEY] : (row[column] ?? '').toString().toLowerCase();
  }

  canExport(): boolean {
    return this.userRole === 'OWNER' || this.userRole === 'ADMINISTRATOR';
  }

  exportExcel(): void {
    if (!this.imgParam || this.dataSource.filteredData.length === 0) return;
    const labels = this.tableHeaders.map((h) => this.label(h));
    // Named by the poster id: some browsers refuse Gujarati letters in file names.
    const rows = this.exportRows();
    exportExcel(`poster-${this.imgParam}-${new Date().toISOString().slice(0, 10)}`, labels, rows);
    this.logExport('excel', rows.length);
  }

  /** Print, or "Save as PDF" from the print window: the browser shows Gujarati correctly. */
  exportPdf(): void {
    if (!this.imgParam || this.dataSource.filteredData.length === 0) return;
    const labels = this.tableHeaders.map((h) => this.label(h));
    const rows = this.exportRows();
    const filters = [this.search && `${this.i18n.t('Search')}: ${this.search}`, (this.from || this.to) && `${this.i18n.t('Filled in')}: ${this.i18n.day(this.from) || '…'} – ${this.i18n.day(this.to) || '…'}`].filter(Boolean);
    this.logExport('print', rows.length);
    printTable(
      this.posterTitle || this.imgParam,
      [this.i18n.t('{n} form|{n} forms', { n: rows.length }), ...filters, this.i18n.t('printed {date}', { date: this.i18n.day(new Date(), 'time') })].join(' · '),
      labels,
      rows
    );
  }

  /** Every export goes in the activity log; a failure to log never blocks the file. */
  private logExport(kind: 'excel' | 'print', rows: number): void {
    if (this.imgParam) this.trackService.logExport(this.imgParam, kind, rows).subscribe({ error: () => {} });
  }

  // ---- Search and dates (on this page; the exports use the same rows) ----

  search = '';
  from = '';
  to = '';

  applyFilter(): void {
    // Any non-empty string makes the table call the filter below.
    this.dataSource.filter = JSON.stringify([this.search.trim().toLowerCase(), this.from, this.to]);
    this.paginator?.firstPage();
  }

  clearFilter(): void {
    this.search = '';
    this.from = '';
    this.to = '';
    this.applyFilter();
  }

  get filtered(): boolean {
    return !!(this.search.trim() || this.from || this.to);
  }

  private matches(row: any): boolean {
    const term = this.search.trim().toLowerCase();
    if (term && !this.tableHeaders.some((h) => String(row[h] ?? '').toLowerCase().includes(term))) return false;
    const ts = row[TS_KEY];
    // The date inputs are days in this browser's time.
    if (this.from && ts < new Date(this.from + 'T00:00:00').getTime()) return false;
    if (this.to && ts >= new Date(this.to + 'T00:00:00').getTime() + 86400e3) return false;
    return true;
  }

  onThumbError(event: Event, id: string): void {
    const img = event.target as HTMLImageElement;
    img.style.display = 'none';
    const fallback = img.nextElementSibling as HTMLElement;
    if (fallback) fallback.style.display = 'flex';
  }
}
