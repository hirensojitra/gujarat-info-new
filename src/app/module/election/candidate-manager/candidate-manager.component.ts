import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ElectionService } from 'src/app/common/services/election.service';
import { ToastService } from 'src/app/common/services/toast.service';
import { environment } from 'src/environments/environment';
import { ConfirmDialogService } from 'src/app/common/services/confirm-dialog.service';

@Component({
  selector: 'app-candidate-manager',
  templateUrl: './candidate-manager.component.html',
  styleUrl: './candidate-manager.component.scss'
})
export class CandidateManagerComponent implements OnInit {
  candidates: any[] = [];
  filteredCandidates: any[] = [];
  pagedCandidates: any[] = [];
  parties: any[] = [];
  isLoading = true;

  searchTerm = '';
  filterOrgType = '';

  pagination = {
    page: 1,
    limit: 10,
    sortBy: 'id',
    sortOrder: 'DESC'
  };
  totalCandidates = 0;

  readonly backendUrl = environment.GraphApi;

  readonly orgTypes = [
    'મહાનગર પાલિકા', 'નગર પાલિકા', 'જિલ્લા પંચાયત',
    'તાલુકા પંચાયત', 'ગ્રામ પંચાયત'
  ];

  constructor(
    private confirmDialog: ConfirmDialogService,
    private electionService: ElectionService,
    private toastService: ToastService,
    private router: Router
  ) {}

  ngOnInit(): void {
    const saved = sessionStorage.getItem('candidateListState');
    if (saved) {
      try {
        const s = JSON.parse(saved);
        this.pagination = s.pagination;
        this.searchTerm = s.searchTerm || '';
        this.filterOrgType = s.filterOrgType || '';
      } catch (e) {}
    }
    this.loadParties();
    this.loadCandidates();
  }

  saveState(): void {
    sessionStorage.setItem('candidateListState', JSON.stringify({
      pagination: this.pagination,
      searchTerm: this.searchTerm,
      filterOrgType: this.filterOrgType
    }));
  }

  loadParties(): void {
    this.electionService.getParties().subscribe({
      next: (data) => { this.parties = data.filter((p: any) => p.is_active); },
      error: (err) => {
        console.error('Parties error', err);
        this.toastService.show('Could not load the party list. Refresh the page to try again.', { class: 'bg-danger', title: 'Error' });
      }
    });
  }

  loadCandidates(): void {
    this.isLoading = true;
    this.electionService.getCandidates().subscribe({
      next: (data) => {
        this.candidates = data;
        this.filterCandidates();
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Candidates error', err);
        this.isLoading = false;
        this.toastService.show('Could not load candidates. Refresh the page to try again.', { class: 'bg-danger', title: 'Error' });
      }
    });
  }

  onSearch(event: any) {
    this.searchTerm = event.target.value;
    this.pagination.page = 1;
    this.saveState();
    this.filterCandidates();
  }

  onOrgTypeChange() {
    this.pagination.page = 1;
    this.saveState();
    this.filterCandidates();
  }

  filterCandidates(): void {
    let temp = [...this.candidates];
    if (this.filterOrgType) {
      temp = temp.filter(c => c.organization?.type === this.filterOrgType);
    }
    if (this.searchTerm) {
      const q = this.searchTerm.toLowerCase();
      temp = temp.filter(c =>
        c.full_name?.toLowerCase().includes(q) ||
        c.mobile_number?.includes(q) ||
        (c.seat_name && c.seat_name.toLowerCase().includes(q)) ||
        (c.organization?.name && c.organization.name.toLowerCase().includes(q))
      );
    }
    
    // Sort
    temp.sort((a, b) => {
      let valA: any = a[this.pagination.sortBy];
      let valB: any = b[this.pagination.sortBy];

      if (this.pagination.sortBy === 'organization_id') {
        valA = a.organization?.name || '';
        valB = b.organization?.name || '';
      } else if (this.pagination.sortBy === 'party_id') {
        valA = this.getPartyName(a.party_id);
        valB = this.getPartyName(b.party_id);
      }

      valA = valA || '';
      valB = valB || '';

      if (typeof valA === 'string') valA = valA.toLowerCase();
      if (typeof valB === 'string') valB = valB.toLowerCase();
      
      if (valA < valB) return this.pagination.sortOrder === 'ASC' ? -1 : 1;
      if (valA > valB) return this.pagination.sortOrder === 'ASC' ? 1 : -1;
      return 0;
    });

    this.filteredCandidates = temp;
    this.totalCandidates = temp.length;
    this.applyPagination();
  }

  applyPagination(): void {
    const startIndex = (this.pagination.page - 1) * this.pagination.limit;
    const endIndex = startIndex + this.pagination.limit;
    this.pagedCandidates = this.filteredCandidates.slice(startIndex, endIndex);
  }

  sort(column: string) {
    if (this.pagination.sortBy === column) {
      this.pagination.sortOrder = this.pagination.sortOrder === 'ASC' ? 'DESC' : 'ASC';
    } else {
      this.pagination.sortBy = column;
      this.pagination.sortOrder = 'ASC';
    }
    this.saveState();
    this.filterCandidates();
  }

  changePage(page: number) {
    if (this.pagination.page === page) return;
    this.pagination.page = page;
    this.saveState();
    this.applyPagination();
  }

  changePageSize(limit: number) {
    if (this.pagination.limit === limit) return;
    this.pagination.limit = limit;
    this.pagination.page = 1;
    this.saveState();
    this.applyPagination();
  }

  getPartyName(partyId: string): string {
    const p = this.parties.find((p: any) => p.id === partyId);
    return p ? p.name : '—';
  }

  toggleActive(candidate: any): void {
    const newStatus = !candidate.is_active;
    this.electionService.updateCandidate({ id: candidate.id, is_active: newStatus }).subscribe({
      next: () => { candidate.is_active = newStatus; },
      error: () => {
        candidate.is_active = !newStatus;
        this.toastService.show('Failed to update status.', { class: 'bg-danger', title: 'Error' });
      }
    });
  }

  async confirmDelete(candidate: any): Promise<void> {
    const ok = await this.confirmDialog.ask({
      title: 'Delete this candidate?',
      subject: candidate.full_name,
      message: 'The candidate is deleted permanently. This cannot be undone.',
    });
    if (!ok) return;
    this.electionService.deleteCandidate(candidate.id).subscribe({
      next: () => {
        this.loadCandidates();
        this.toastService.show('Candidate removed.', { class: 'bg-success', title: 'Deleted' });
      },
      error: () => this.toastService.show('The candidate could not be deleted. Try again.', { class: 'bg-danger', title: 'Error' })
    });
  }

  goToNew(): void {
    this.router.navigate(['/election/candidates/new']);
  }

  goToCandidate(id: string): void {
    this.router.navigate(['/election/candidates', id]);
  }

  hasCandidateImage(c: any, angleField: string): boolean {
    if (c.image_sets && c.image_sets.length > 0) {
      return c.image_sets.some((s: any) => !!s[angleField]);
    }
    return !!c[angleField];
  }
}
