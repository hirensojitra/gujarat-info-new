import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AuthenticationService } from 'src/app/common/services/authentication.service';
import { TrackService } from 'src/app/common/services/track.service';
import { UserPublicInfo } from 'src/app/graphql/types/login.types';
import { RoleService } from 'src/app/common/services/role.service';
import { Role } from 'src/app/graphql/types/role.types';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

@Component({
  selector: 'app-track-view',
  templateUrl: './track-view.component.html',
  styleUrls: ['./track-view.component.scss']
})
export class TrackViewComponent implements OnInit {
  imgParam: string | null = null;
  trackedData: any[] = [];
  tableHeaders: string[] = [];
  user: UserPublicInfo | null = null;
  roles: Role[] = [];
  userRole: string | null = null;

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
        this.trackedData = data.map(d => {
          const valueData = typeof d.value_data === 'string' ? JSON.parse(d.value_data) : d.value_data;
          return {
            timestamp: new Date(d.timestamp).toLocaleString(),
            ...valueData
          }
        });
        if (this.trackedData.length > 0) {
          this.tableHeaders = Object.keys(this.trackedData[0]);
        }
      });
    }
  }

  canExport(): boolean {
    return this.userRole === 'OWNER' || this.userRole === 'ADMINISTRATOR';
  }

  exportExcel(): void {
    if (!this.imgParam || this.trackedData.length === 0) return;
    
    const worksheet = XLSX.utils.json_to_sheet(this.trackedData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'TrackData');
    
    // Save the file
    XLSX.writeFile(workbook, `${this.imgParam}.xlsx`);
  }

  exportPdf(): void {
    if (!this.imgParam || this.trackedData.length === 0) return;

    const doc = new jsPDF('landscape');
    
    doc.setFontSize(16);
    doc.text(`Track Data - ${this.imgParam}`, 14, 15);
    
    // Create rows arrays correctly matching the headers
    const body = this.trackedData.map(row => {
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
}