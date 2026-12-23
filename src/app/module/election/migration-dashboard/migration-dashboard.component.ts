import { Component, OnInit } from '@angular/core';
import { ElectionService } from 'src/app/common/services/election.service';
import { GraphElectionService } from 'src/app/common/services/graph-election.service';
import { GraphDelimitationService } from 'src/app/common/services/graph-delimitation.service';
import { GraphOrganizationService } from 'src/app/common/services/graph-organization.service';
import { ToastService } from 'src/app/common/services/toast.service';

@Component({
  selector: 'app-migration-dashboard',
  templateUrl: './migration-dashboard.component.html',
  styleUrls: ['./migration-dashboard.component.scss']
})
export class MigrationDashboardComponent implements OnInit {
  legacyCandidates: any[] = [];
  isLoading = true;

  // Per-candidate mapping state
  mappingState: Record<string, { election_id: string; electoral_zone_id: string; seat_index: number | null }> = {};

  // Loaded data for dropdowns
  elections: any[] = [];
  zones: any[] = [];
  zonesByElection: Record<string, any[]> = {};

  allElections: any[] = [];
  electionsLoading = false;
  /** Loading elections failed: don't claim that none exist. */
  electionsFailed = false;

  constructor(
    private electionService: ElectionService,
    private graphElectionService: GraphElectionService,
    private delimService: GraphDelimitationService,
    private toastService: ToastService
  ) {}

  ngOnInit(): void {
    this.loadLegacyCandidates();
    this.loadAllElections();
  }

  loadLegacyCandidates(): void {
    this.isLoading = true;
    this.electionService.getLegacyCandidates().subscribe({
      next: (data) => {
        this.legacyCandidates = data;
        data.forEach((c: any) => {
          this.mappingState[c.id] = { election_id: '', electoral_zone_id: '', seat_index: null };
        });
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
        this.toastService.show('Could not load candidates. Refresh the page to try again.', { class: 'bg-danger', title: 'Error' });
      }
    });
  }

  loadAllElections(): void {
    this.electionsLoading = true;
    this.graphElectionService.getElections().subscribe({
      next: (data) => { this.allElections = data; this.electionsLoading = false; },
      error: () => {
        this.electionsLoading = false;
        this.electionsFailed = true;
        this.toastService.show('Could not load elections. Refresh the page to try again.', { class: 'bg-danger', title: 'Error' });
      }
    });
  }

  getElectionsForOrg(orgId: string): any[] {
    return this.allElections.filter(e => e.organization_id === orgId);
  }

  onElectionChange(candidateId: string): void {
    const state = this.mappingState[candidateId];
    if (!state || !state.election_id) return;
    const election = this.allElections.find(e => e.id === state.election_id);
    if (election?.delimitation_set_id && !this.zonesByElection[state.election_id]) {
      this.delimService.getElectoralZones(election.delimitation_set_id).subscribe({
        next: (zones) => { this.zonesByElection[state.election_id] = zones; }
      });
    }
  }

  getZonesForElection(electionId: string): any[] {
    return this.zonesByElection[electionId] || [];
  }

  confirmMapping(candidate: any): void {
    const state = this.mappingState[candidate.id];
    if (!state?.election_id || !state?.electoral_zone_id) {
      this.toastService.show('Please select both election and zone.', { class: 'bg-warning', title: 'Incomplete' });
      return;
    }
    this.electionService.migrateCandidateToZone({
      candidate_id: candidate.id,
      election_id: state.election_id,
      electoral_zone_id: state.electoral_zone_id,
      seat_index: state.seat_index || undefined
    }).subscribe({
      next: () => {
        this.legacyCandidates = this.legacyCandidates.filter(c => c.id !== candidate.id);
        this.toastService.show(`${candidate.full_name} migrated successfully.`, { class: 'bg-success', title: 'Migrated' });
      },
      error: (err) => this.toastService.show(err.message, { class: 'bg-danger', title: 'Error' })
    });
  }
}
