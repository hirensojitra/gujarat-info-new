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

    if (this.imgParam) {
      this.trackService.getTrackData(this.imgParam).subscribe(data => {
        let trackedData = data.map((d: any) => {
          const valueData = typeof d.value_data === 'string' ? JSON.parse(d.value_data) : d.value_data;
          const ts = d.timestamp
            ? new Date(
                Number.isFinite(+d.timestamp) && `${+d.timestamp}` === `${d.timestamp}`
                  ? +d.timestamp
                  : d.timestamp
              )
            : new Date();

          const day = String(ts.getDate()).padStart(2, '0');
          const month = String(ts.getMonth() + 1).padStart(2, '0');
          const year = ts.getFullYear();
          let hours = ts.getHours();
          const minutes = String(ts.getMinutes()).padStart(2, '0');
          const ampm = hours >= 12 ? 'PM' : 'AM';
          hours = hours % 12;
          hours = hours ? hours : 12;
          const formattedDate = `${day}/${month}/${year} ${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;

          return {
            rawTs: ts.getTime(),
            timestamp: formattedDate,
            ...valueData
          };
        }).sort((a: any, b: any) => b.rawTs - a.rawTs);

        trackedData = trackedData.map((item: any) => {
          const { rawTs, ...rest } = item;
          return rest;
        });

        if (trackedData.length > 0) {
          this.tableHeaders = Object.keys(trackedData[0]);
        }
        
        this.dataSource.data = trackedData;
      });
    }
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  canExport(): boolean {
    return this.userRole === 'OWNER' || this.userRole === 'ADMINISTRATOR';
  }

  exportExcel(): void {
    if (!this.imgParam || this.dataSource.data.length === 0) return;
    
    // Explicitly scope export to the visible/filtered dataset as requested in the plan
    const dataToExport = this.dataSource.filteredData.length > 0 ? this.dataSource.filteredData : this.dataSource.data;
    
    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'TrackData');
    
    XLSX.writeFile(workbook, `${this.imgParam}.xlsx`);
  }

  exportPdf(): void {
    if (!this.imgParam || this.dataSource.data.length === 0) return;

    const dataToExport = this.dataSource.filteredData.length > 0 ? this.dataSource.filteredData : this.dataSource.data;

    const doc = new jsPDF('landscape');
    doc.setFontSize(16);
    doc.text(`Track Data - ${this.imgParam}`, 14, 15);
    
    const body = dataToExport.map(row => {
      return this.tableHeaders.map(header => row[header] !== undefined && row[header] !== null ? row[header].toString() : '');
    });

    autoTable(doc, {
      head: [this.tableHeaders],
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