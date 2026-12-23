import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ElectionPostDetailRestService } from 'src/app/common/services/election-post-detail-rest.service';
import { ToastService } from 'src/app/common/services/toast.service';
import { environment } from 'src/environments/environment';
import { ConfirmDialogService } from 'src/app/common/services/confirm-dialog.service';

@Component({
  selector: 'app-template-list',
  templateUrl: './template-list.component.html',
  styleUrls: ['./template-list.component.scss'],
})
export class TemplateListComponent implements OnInit {
  templates: any[] = [];
  filteredTemplates: any[] = [];
  isLoading = true;
  searchTerm = '';
  filterOrgType = '';
  filterTemplateType = '';
  filterPublished = '';
  currentPage = 1;
  totalPages = 1;
  limit = 12;

  readonly imgUrl = environment.MasterApi + '/thumb-images/';

  readonly orgTypes = [
    'મહાનગર પાલિકા', 'નગર પાલિકા', 'જિલ્લા પંચાયત',
    'તાલુકા પંચાયત', 'ગ્રામ પંચાયત'
  ];

  constructor(
    private confirmDialog: ConfirmDialogService,
    private postService: ElectionPostDetailRestService,
    private router: Router,
    private toastService: ToastService
  ) {}

  ngOnInit(): void {
    this.loadTemplates();
  }

  loadTemplates(): void {
    this.isLoading = true;
    this.postService.getAllPosts({
      page: this.currentPage,
      limit: this.limit,
      search: this.searchTerm,
      target_organization_type: this.filterOrgType,
      templateType: this.filterTemplateType,
      published: this.filterPublished === 'yes' ? true : (this.filterPublished === 'no' ? false : undefined),
      sortBy: 'created_at',
      order: 'desc'
    }).subscribe({
      next: (res) => {
        this.templates = res.posts || [];
        this.totalPages = res.pagination?.totalPages || 1;
        this.applyFilter();
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error loading templates', err);
        this.isLoading = false;
        this.toastService.show('Failed to load templates.', { class: 'bg-danger', title: 'Error' });
      }
    });
  }

  applyFilter(): void {
    let result = [...this.templates];

    if (this.filterTemplateType) {
      result = result.filter(t => (t.templateType || 'campaign') === this.filterTemplateType);
    }

    if (this.filterPublished === 'yes') {
      result = result.filter(t => t.published);
    } else if (this.filterPublished === 'no') {
      result = result.filter(t => !t.published);
    }

    this.filteredTemplates = result;
  }

  onSearch(): void {
    this.currentPage = 1;
    this.loadTemplates();
  }

  clearSearch(): void {
    this.searchTerm = '';
    this.onSearch();
  }

  onFilterChange(): void {
    this.currentPage = 1;
    this.loadTemplates();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.loadTemplates();
  }

  createNew(): void {
    this.router.navigate(['/election/template-editor/new']);
  }

  editTemplate(id: string): void {
    this.router.navigate(['/election/template-editor', id]);
  }

  async deleteTemplate(template: any): Promise<void> {
    const ok = await this.confirmDialog.ask({
      title: 'Delete this template?',
      subject: template.title,
      message: 'It is removed from this list.',
    });
    if (!ok) return;
    this.postService.softDeletePost(template.id).subscribe({
      next: () => {
        this.toastService.show('Template deleted.', { class: 'bg-success', title: 'Deleted' });
        this.loadTemplates();
      },
      error: () => {
        this.toastService.show('Failed to delete template.', { class: 'bg-danger', title: 'Error' });
      }
    });
  }

  getOrgTypeLabel(template: any): string {
    return template.target_organization_type || 'All Types';
  }

  getTemplateTypeLabel(template: any): string {
    const type = template.templateType || 'campaign';
    return type === 'campaign' ? 'Campaign' : 'Supporter';
  }

  getTemplateTypeIcon(template: any): string {
    const type = template.templateType || 'campaign';
    return type === 'campaign' ? 'fa-bullhorn' : 'fa-heart';
  }

  getTemplateTypeBadge(template: any): string {
    const type = template.templateType || 'campaign';
    return type === 'campaign' ? 'bg-primary' : 'bg-danger';
  }

  getThumbnailUrl(template: any): string {
    return this.imgUrl + template.id + '?quality=50';
  }

  get pageNumbers(): number[] {
    const pages: number[] = [];
    const start = Math.max(1, this.currentPage - 2);
    const end = Math.min(this.totalPages, this.currentPage + 2);
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  }
}
