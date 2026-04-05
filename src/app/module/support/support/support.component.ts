import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { GraphOrganizationService } from '../../../common/services/graph-organization.service';
import { ToastService } from '../../../common/services/toast.service';

@Component({
  selector: 'app-support',
  templateUrl: './support.component.html',
  styleUrl: './support.component.scss'
})
export class SupportComponent implements OnInit {
  organizations: any[] = [];
  selectedOrgId: string = '';
  
  candidatesForOrg: any[] = [];
  selectedCandidateId: string = '';
  
  loading: boolean = true;
  orgSlugParam: string | null = null;
  
  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private orgService: GraphOrganizationService,
    private toastService: ToastService
  ) {}

  ngOnInit(): void {
    this.orgSlugParam = this.route.snapshot.paramMap.get('orgSlug');
    this.loadOrganizations();
  }

  loadOrganizations(): void {
    this.loading = true;
    this.orgService.getActiveOrganizationsWithCandidates().subscribe({
      next: (orgs) => {
        this.organizations = orgs || [];
        this.loading = false;
        
        // If a slug was passed (which we map to org ID or fuzzy match name)
        if (this.orgSlugParam) {
          const match = this.organizations.find(
            (o) => o.id === this.orgSlugParam || this.slugify(o.name) === this.orgSlugParam
          );
          if (match) {
            this.selectedOrgId = match.id;
            this.onOrgChange();
          }
        }
      },
      error: (err) => {
        console.error(err);
        this.toastService.show('Failed to load organizations', { class: 'bg-danger' });
        this.loading = false;
      }
    });
  }

  slugify(text: string): string {
    if (!text) return '';
    return text.toString().toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  onOrgChange(): void {
    this.selectedCandidateId = '';
    const org = this.organizations.find(o => o.id === this.selectedOrgId);
    if (!org) {
      this.candidatesForOrg = [];
      return;
    }
    
    // We expect candidates to be populated from the new GraphQL query
    // If it's undefined, default to empty
    this.candidatesForOrg = org.candidates?.filter((c: any) => c.is_active !== false) || [];
  }

  onCandidateChange(): void {
    // optional logic when candidate changes
  }

  generatePoster(): void {
    if (!this.selectedOrgId || !this.selectedCandidateId) {
      this.toastService.show('Please select a candidate first', { class: 'bg-danger' });
      return;
    }

    this.loading = true;
    this.orgService.getPosterTemplates(this.selectedOrgId).subscribe({
      next: (templates) => {
        this.loading = false;
        const supporterTemplate = templates.find((t: any) => t.role === 'supporter' && t.is_active);
        
        if (supporterTemplate && supporterTemplate.post_id) {
          // Navigate to the actual poster canvas wizard!
          this.router.navigate(['/poster', supporterTemplate.post_id], {
            queryParams: { 
              candidate_id: this.selectedCandidateId, 
              mode: 'supporter' 
            }
          });
        } else {
          this.toastService.show('This organization has no active supporter template assigned.', { class: 'bg-warning' });
        }
      },
      error: (err) => {
        console.error(err);
        this.loading = false;
        this.toastService.show('Failed to load poster templates', { class: 'bg-danger' });
      }
    });
  }
}
