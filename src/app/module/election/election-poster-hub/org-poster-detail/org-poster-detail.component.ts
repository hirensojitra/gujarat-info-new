import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { GraphOrganizationService } from 'src/app/common/services/graph-organization.service';
import { ElectionPostDetailRestService } from 'src/app/common/services/election-post-detail-rest.service';
import { ToastService } from 'src/app/common/services/toast.service';
import { environment } from 'src/environments/environment';
import { ConfirmDialogService } from 'src/app/common/services/confirm-dialog.service';

@Component({
  selector: 'app-org-poster-detail',
  templateUrl: './org-poster-detail.component.html',
  styleUrls: ['./org-poster-detail.component.scss']
})
export class OrgPosterDetailComponent implements OnInit {

  // Core data
  org: any = null;
  candidates: any[] = [];
  templates: any[] = [];
  isLoading = true;

  // Inline Assign Panel
  showAssignPanel = false;
  availablePosts: any[] = [];
  postsLoading = false;
  assignRole: 'campaigner' | 'supporter' = 'campaigner';
  assignSearch = '';
  selectedPostId = '';
  assignLabel = '';
  assignImageSetId: string = '';
  isSavingTemplate = false;

  // Link feedback
  copiedKey = '';

  readonly backendUrl  = environment.GraphApi;
  readonly posterBase  = window.location.origin + '/poster/';
  readonly thumbBase   = environment.MasterApi + '/thumb-images/';

  getThumbnailUrl(postId: string): string {
    return this.thumbBase + postId + '?quality=50';
  }

  constructor(
    private confirmDialog: ConfirmDialogService,
    private route: ActivatedRoute,
    private router: Router,
    private orgService: GraphOrganizationService,
    private postService: ElectionPostDetailRestService,
    private toastService: ToastService
  ) {}

  ngOnInit(): void {
    const orgId = this.route.snapshot.paramMap.get('orgId')!;
    this.loadOrgDetail(orgId);
  }

  loadOrgDetail(orgId: string): void {
    this.isLoading = true;
    this.orgService.getActiveOrganizationsWithCandidates().subscribe({
      next: (orgs) => {
        this.org = orgs.find((o: any) => o.id === orgId) || null;
        this.candidates = [...(this.org?.candidates || [])]; // spread — Apollo arrays are frozen
        this.isLoading = false;
        if (this.org) {
          this.loadTemplates();
        }
      },
      error: () => {
        this.isLoading = false;
        this.toastService.show('Failed to load organization.', { class: 'bg-danger', title: 'Error' });
      }
    });
  }

  loadTemplates(): void {
    this.orgService.getPosterTemplates(this.org.id).subscribe({
      next: (tpls) => { this.templates = tpls.map((t: any) => ({ ...t })); }, // clone to avoid frozen objects
      error: () => this.toastService.show('Could not load the assigned templates. Refresh the page to try again.', { class: 'bg-danger', title: 'Error' })
    });
  }

  goBack(): void {
    this.router.navigate(['/election/poster-hub']);
  }

  getLocation(org: any): string {
    return org?.city?.name || org?.taluka?.name || org?.district?.name || '';
  }

  // ─── Assign Panel ─────────────────────────────────────────────────────────

  toggleAssignPanel(): void {
    this.showAssignPanel = !this.showAssignPanel;
    if (this.showAssignPanel) {
      this.selectedPostId = '';
      this.assignLabel    = '';
      this.assignSearch   = '';
      this.assignImageSetId = '';
      if (!this.availablePosts.length) this.loadPosts();
    }
  }

  loadPosts(): void {
    this.postsLoading = true;
    this.postService.getAllPosts({ page: 1, limit: 100, published: true }).subscribe({
      next: (res) => {
        this.availablePosts = (res.posts || []).filter((p: any) =>
          !p.target_organization_type || p.target_organization_type === this.org?.type
        );
        this.postsLoading = false;
      },
      error: () => {
        this.postsLoading = false;
        this.toastService.show('Could not load the template list. Refresh the page to try again.', { class: 'bg-danger', title: 'Error' });
      }
    });
  }

  get filteredPosts(): any[] {
    const assignedIds = new Set(this.templates.map(t => t.post_id));
    const q = this.assignSearch.toLowerCase();
    return this.availablePosts.filter(p => !assignedIds.has(p.id) && (!q || p.title?.toLowerCase().includes(q)));
  }

  selectPost(post: any): void {
    this.selectedPostId = post.id;
    if (!this.assignLabel) {
      this.assignLabel = this.assignRole === 'campaigner' ? 'Campaigner Poster' : 'Supporter Poster';
    }
  }

  saveTemplate(): void {
    if (!this.selectedPostId || !this.org) return;
    this.isSavingTemplate = true;
    this.orgService.addPosterTemplate({
      organization_id: this.org.id,
      post_id: this.selectedPostId,
      role: this.assignRole,
      label: this.assignLabel ||
             (this.assignRole === 'campaigner' ? 'Campaigner Poster' : 'Supporter Poster'),
      sort_order: this.templates.length,
      required_image_set_id: this.assignImageSetId || undefined
    }).subscribe({
      next: (tpl) => {
        this.templates = [...this.templates, { ...tpl }]; // clone new object
        this.isSavingTemplate = false;
        this.showAssignPanel  = false;
        this.selectedPostId   = '';
        this.assignLabel      = '';
        this.assignImageSetId = '';
        this.toastService.show('Template assigned!', { class: 'bg-success', title: 'Saved' });
      },
      error: () => {
        this.isSavingTemplate = false;
        this.toastService.show('Failed to assign template.', { class: 'bg-danger', title: 'Error' });
      }
    });
  }

  get orgImageSets(): any[] {
    return this.org?.image_sets || [];
  }

  changeTemplateSet(tpl: any, setId: string): void {
    this.orgService.updatePosterTemplate(tpl.id, { required_image_set_id: setId || null as any }).subscribe({
      next: (updated) => {
        tpl.required_image_set_id = updated.required_image_set_id;
        tpl.required_image_set = updated.required_image_set;
        this.toastService.show('Image set updated.', { class: 'bg-success', title: 'Updated' });
      },
      error: () => this.toastService.show('Failed to update set.', { class: 'bg-danger', title: 'Error' })
    });
  }

  async removeTemplate(tpl: any): Promise<void> {
    const ok = await this.confirmDialog.ask({
      title: 'Remove this template from the organization?',
      subject: tpl.label,
      message: 'The template itself is kept; it is only unlinked from this organization.',
      confirmText: 'Remove',
    });
    if (!ok) return;
    this.orgService.removePosterTemplate(tpl.id).subscribe({
      next: () => {
        this.templates = this.templates.filter(t => t.id !== tpl.id);
        this.toastService.show('Template removed.', { class: 'bg-success', title: 'Removed' });
      },
      error: () => this.toastService.show('The template could not be removed. Try again.', { class: 'bg-danger', title: 'Error' }),
    });
  }

  editTemplate(postId: string): void {
    this.router.navigate(['/election/template-editor', postId]);
  }

  togglePublishTemplate(tpl: any): void {
    const nextState = !tpl.is_active;
    const previousState = tpl.is_active;
    
    // Optimistic UI update
    tpl.is_active = nextState;
    // We create a new array to trigger Angular's change detection optimally
    this.templates = [...this.templates];
    
    this.orgService.updatePosterTemplate(tpl.id, { is_active: nextState }).subscribe({
      next: () => {
        this.toastService.show(nextState ? 'Template published' : 'Template unpublished', { class: 'bg-success', title: 'Status Updated' });
      },
      error: () => {
        tpl.is_active = previousState;
        this.templates = [...this.templates];
        this.toastService.show('Failed to change publish status.', { class: 'bg-danger', title: 'Error' });
      }
    });
  }

  // ─── Link generation ──────────────────────────────────────────────────────

  getPosterLink(candidate: any, template: any): string {
    const params = new URLSearchParams({ candidate_id: candidate.id, mode: template.role });
    return `${this.posterBase}${template.post_id}?${params}`;
  }

  copyLink(candidate: any, template: any): void {
    const link = this.getPosterLink(candidate, template);
    const key  = `${candidate.id}-${template.id}`;
    navigator.clipboard.writeText(link).then(() => {
      this.copiedKey = key;
      this.toastService.show('Link copied!', { class: 'bg-success', title: template.label });
      setTimeout(() => { if (this.copiedKey === key) this.copiedKey = ''; }, 2500);
    });
  }

  openLink(candidate: any, template: any): void {
    window.open(this.getPosterLink(candidate, template), '_blank');
  }

  // ─── Showcase Links ───────────────────────────────────────────────────────

  copyOrgShowcaseLink(): void {
    const link = window.location.origin + '/latest/org-showcase/' + this.org.id;
    navigator.clipboard.writeText(link).then(() => {
      this.toastService.show('Organization Profile link copied!', { class: 'bg-success', title: 'Showcase URL' });
    });
  }

  copyCandidateShowcaseLink(candidateId: string): void {
    const link = window.location.origin + '/latest/candidate-showcase/' + candidateId;
    navigator.clipboard.writeText(link).then(() => {
      this.toastService.show('Candidate Profile link copied!', { class: 'bg-success', title: 'Showcase URL' });
    });
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  assignedCampaignerTemplates(): any[] {
    return this.templates.filter(t => t.role === 'campaigner');
  }

  assignedSupporterTemplates(): any[] {
    return this.templates.filter(t => t.role === 'supporter');
  }

  activeCampaignerTemplates(): any[] {
    return this.templates.filter(t => t.role === 'campaigner' && t.is_active);
  }

  activeSupporterTemplates(): any[] {
    return this.templates.filter(t => t.role === 'supporter' && t.is_active);
  }

  hasPhoto(c: any): boolean {
    return !!c.img_front;
  }
}
