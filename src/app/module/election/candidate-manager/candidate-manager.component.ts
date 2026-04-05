import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ElectionService } from 'src/app/common/services/election.service';
import { ToastService } from 'src/app/common/services/toast.service';
import { environment } from 'src/environments/environment';

@Component({
  selector: 'app-candidate-manager',
  templateUrl: './candidate-manager.component.html',
  styleUrl: './candidate-manager.component.scss'
})
export class CandidateManagerComponent implements OnInit {
  candidates: any[] = [];
  filteredCandidates: any[] = [];
  parties: any[] = [];
  isLoading = true;

  searchTerm = '';
  filterOrgType = '';

  readonly backendUrl = environment.GraphApi;

  readonly orgTypes = [
    'મહાનગર પાલિકા', 'નગર પાલિકા', 'જિલ્લા પંચાયત',
    'તાલુકા પંચાયત', 'ગ્રામ પંચાયત'
  ];

  constructor(
    private electionService: ElectionService,
    private toastService: ToastService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadParties();
    this.loadCandidates();
  }

  loadParties(): void {
    this.electionService.getParties().subscribe({
      next: (data) => { this.parties = data.filter((p: any) => p.is_active); },
      error: (err) => console.error('Parties error', err)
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
      }
    });
  }

  filterCandidates(): void {
    let temp = [...this.candidates];
    if (this.filterOrgType) {
      temp = temp.filter(c => c.organization?.type === this.filterOrgType);
    }
    if (this.searchTerm) {
      const q = this.searchTerm.toLowerCase();
      temp = temp.filter(c =>
        c.full_name.toLowerCase().includes(q) ||
        c.mobile_number.includes(q) ||
        (c.seat_name && c.seat_name.toLowerCase().includes(q)) ||
        (c.organization?.name && c.organization.name.toLowerCase().includes(q))
      );
    }
    this.filteredCandidates = temp;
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

  confirmDelete(candidate: any): void {
    if (!confirm(`Remove ${candidate.full_name}?`)) return;
    this.electionService.deleteCandidate(candidate.id).subscribe({
      next: () => {
        this.loadCandidates();
        this.toastService.show('Candidate removed.', { class: 'bg-success', title: 'Deleted' });
      },
      error: () => this.toastService.show('Could not delete.', { class: 'bg-danger', title: 'Error' })
    });
  }

  goToNew(): void {
    this.router.navigate(['/election/candidates/new']);
  }

  goToCandidate(id: string): void {
    this.router.navigate(['/election/candidates', id]);
  }
}
