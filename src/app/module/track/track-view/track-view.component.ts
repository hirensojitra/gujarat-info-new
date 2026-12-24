import { Component, OnInit, ViewChild, AfterViewInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AuthenticationService } from 'src/app/common/services/authentication.service';
import { TrackService } from 'src/app/common/services/track.service';
import { UserPublicInfo } from 'src/app/graphql/types/login.types';
import { RoleService } from 'src/app/common/services/role.service';
import { Role } from 'src/app/graphql/types/role.types';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { environment } from 'src/environments/environment';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';

/** Hidden per-row key holding the time in milliseconds, used for sorting by date. */
const TS_KEY = '__ts';

@Component({
  selector: 'app-track-view',
  templateUrl: './track-view.component.html',
  styleUrls: ['./track-view.component.scss']
})
export class TrackViewComponent implements OnInit, AfterViewInit {
  imgParam: string | null = null;
  tableHeaders: string[] = [];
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
    private roleService: RoleService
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
          return { ...(valueData || {}), timestamp: ts ? this.formatDate(ts) : '', [TS_KEY]: ts ? ts.getTime() : 0 };
        }).sort((a: any, b: any) => b[TS_KEY] - a[TS_KEY]);

        // Every field that appears in any row: forms can change over time.
        const headers: string[] = ['timestamp'];
        for (const row of rows) {
          for (const key of Object.keys(row)) {
            if (key !== TS_KEY && !headers.includes(key)) headers.push(key);
          }
        }
        this.tableHeaders = headers;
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
    return header === 'timestamp' ? 'Submitted' : header;
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
    // Sort the date column by the real time, not by its dd/mm/yyyy text.
    this.dataSource.sortingDataAccessor = (row: any, column: string) =>
      column === 'timestamp' ? row[TS_KEY] : (row[column] ?? '').toString().toLowerCase();
  }

  canExport(): boolean {
    return this.userRole === 'OWNER' || this.userRole === 'ADMINISTRATOR';
  }

  exportExcel(): void {
    if (!this.imgParam || this.dataSource.data.length === 0) return;
    
    const worksheet = XLSX.utils.json_to_sheet(this.exportRows(), { header: this.tableHeaders.map((h) => this.label(h)) });
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'TrackData');
    
    XLSX.writeFile(workbook, `${this.imgParam}.xlsx`);
  }

  exportPdf(): void {
    if (!this.imgParam || this.dataSource.data.length === 0) return;

    const doc = new jsPDF('landscape');
    doc.setFontSize(16);
    doc.text(`Track Data - ${this.imgParam}`, 14, 15);
    
    const labels = this.tableHeaders.map((h) => this.label(h));
    const body = this.exportRows().map((row) => labels.map((l) => String(row[l])));

    autoTable(doc, {
      head: [labels],
      body: body,
      startY: 20,
      styles: { fontSize: 8 }
    });
    
    doc.save(`${this.imgParam}.pdf`);
  }

  onThumbError(event: Event, id: string): void {
    const img = event.target as HTMLImageElement;
    img.style.display = 'none';
    const fallback = img.nextElementSibling as HTMLElement;
    if (fallback) fallback.style.display = 'flex';
  }
}
