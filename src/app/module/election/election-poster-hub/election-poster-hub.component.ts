import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { GraphOrganizationService } from 'src/app/common/services/graph-organization.service';
import { ToastService } from 'src/app/common/services/toast.service';

@Component({
  selector: 'app-election-poster-hub',
  templateUrl: './election-poster-hub.component.html',
  styleUrls: ['./election-poster-hub.component.scss']
})
export class ElectionPosterHubComponent implements OnInit {

  organizations: any[] = [];
  filteredOrgs: any[] = [];
  templatesByOrg: Record<string, any[]> = {};
  isLoading = true;
  searchTerm = '';
  filterType = '';

  readonly orgTypes = [
    'મહાનગર પાલિકા', 'નગર પાલિકા', 'જિલ્લા પંચાયત',
    'તાલુકા પંચાયત', 'ગ્રામ પંચાયત'
  ];

  constructor(
    private orgService: GraphOrganizationService,
    private toastService: ToastService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadOrgs();
  }

  loadOrgs(): void {
    this.isLoading = true;
    this.orgService.getActiveOrganizationsWithCandidates().subscribe({
      next: (orgs) => {
        this.organizations = orgs;
        this.applyFilter();
        this.isLoading = false;
        orgs.forEach(org => this.loadTemplates(org.id));
      },
      error: () => {
        this.isLoading = false;
        this.toastService.show('Failed to load organizations.', { class: 'bg-danger', title: 'Error' });
      }
    });
  }

  private templateLoadWarned = false;

  loadTemplates(orgId: string): void {
    this.orgService.getPosterTemplates(orgId).subscribe({
      next: (tpls) => { this.templatesByOrg[orgId] = tpls; },
      // One message for all organizations, not one per card.
      error: () => {
        if (this.templateLoadWarned) return;
        this.templateLoadWarned = true;
        this.toastService.show('Some template counts could not be loaded. Refresh the page to try again.', { class: 'bg-warning text-dark', title: 'Warning' });
      }
    });
  }

  applyFilter(): void {
    const term = this.searchTerm.toLowerCase();
    this.filteredOrgs = this.organizations.filter(o => {
      const matchType   = !this.filterType || o.type === this.filterType;
      const matchSearch = !term
        || o.name.toLowerCase().includes(term)
        || o.district?.name?.toLowerCase().includes(term)
        || o.city?.name?.toLowerCase().includes(term);
      return matchType && matchSearch;
    });
  }

  getLocation(org: any): string {
    return org.city?.name || org.taluka?.name || org.district?.name || '';
  }

  getTemplateCount(orgId: string): number {
    return (this.templatesByOrg[orgId] || []).filter(t => t.is_active).length;
  }

  getCandidateCount(org: any): number {
    return org.candidates?.length || 0;
  }

  goToDetail(org: any): void {
    this.router.navigate(['/election/poster-hub', org.id]);
  }
}
