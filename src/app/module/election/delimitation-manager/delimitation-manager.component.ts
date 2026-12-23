import { Component, OnInit } from '@angular/core';
import { GraphOrganizationService } from 'src/app/common/services/graph-organization.service';
import { GraphDelimitationService } from 'src/app/common/services/graph-delimitation.service';
import { GraphElectionService } from 'src/app/common/services/graph-election.service';
import { ToastService } from 'src/app/common/services/toast.service';
import { ConfirmDialogService } from 'src/app/common/services/confirm-dialog.service';

@Component({
  selector: 'app-delimitation-manager',
  templateUrl: './delimitation-manager.component.html',
  styleUrls: ['./delimitation-manager.component.scss']
})
export class DelimitationManagerComponent implements OnInit {

  // ─── Organization Selection ───────────────────────────────────────────────
  organizations: any[] = [];
  selectedOrgId = '';
  selectedOrg: any = null;
  orgsLoading = true;

  // ─── Delimitation Sets ────────────────────────────────────────────────────
  delimSets: any[] = [];
  selectedSetId = '';
  selectedSet: any = null;
  setsLoading = false;

  // ─── Zones ────────────────────────────────────────────────────────────────
  zones: any[] = [];
  zonesLoading = false;

  // ─── New Set Form ─────────────────────────────────────────────────────────
  showNewSetForm = false;
  newSetName = '';
  newSetYear: number = new Date().getFullYear();

  // ─── New Zone Form ────────────────────────────────────────────────────────
  showNewZoneForm = false;
  newZoneName = '';
  newZoneType = '';
  newZoneParentId = '';
  newZoneSeatCount: number | null = null;

  // ─── Village Assignment ───────────────────────────────────────────────────
  assigningZoneId: string | null = null;
  unassignedVillages: any[] = [];
  selectedVillageIds: Set<string> = new Set();
  villagesLoading = false;

  // ─── Election Management ──────────────────────────────────────────────────
  elections: any[] = [];
  electionsLoading = false;
  showNewElectionForm = false;
  newElectionName = '';
  newElectionYear: number = new Date().getFullYear();
  newElectionDelimSetId = '';

  readonly zoneTypes = [
    { value: 'URBAN_WARD', label: 'Urban Ward (નગર વોર્ડ)' },
    { value: 'TALUKA_SEAT', label: 'Taluka Seat (તાલુકા બેઠક)' },
    { value: 'DISTRICT_SEAT', label: 'District Seat (જિલ્લા બેઠક)' },
    { value: 'GRAM_WARD', label: 'Gram Ward (ગ્રામ વોર્ડ)' },
  ];

  readonly statusColors: Record<string, string> = {
    'DRAFT': 'warning',
    'ACTIVE': 'success',
    'ARCHIVED': 'secondary'
  };

  constructor(
    private confirmDialog: ConfirmDialogService,
    private orgService: GraphOrganizationService,
    private delimService: GraphDelimitationService,
    private electionService: GraphElectionService,
    private toastService: ToastService
  ) {}

  ngOnInit(): void {
    this.loadOrganizations();
  }

  // ─── Organizations ────────────────────────────────────────────────────────
  loadOrganizations(): void {
    this.orgsLoading = true;
    this.orgService.getOrganizations().subscribe({
      next: (orgs) => { this.organizations = orgs; this.orgsLoading = false; },
      error: () => { this.orgsLoading = false; this.loadFailed('organizations'); }
    });
  }

  selectOrganization(): void {
    this.selectedOrg = this.organizations.find(o => o.id === this.selectedOrgId) || null;
    this.selectedSetId = '';
    this.selectedSet = null;
    this.zones = [];
    if (this.selectedOrgId) {
      this.loadDelimSets();
      this.loadElections();
    }
  }

  // ─── Delimitation Sets ────────────────────────────────────────────────────
  loadDelimSets(): void {
    this.setsLoading = true;
    this.delimService.getDelimitationSets(this.selectedOrgId).subscribe({
      next: (sets) => { this.delimSets = sets; this.setsLoading = false; },
      error: () => { this.setsLoading = false; this.loadFailed('delimitation versions'); }
    });
  }

  selectDelimSet(): void {
    this.selectedSet = this.delimSets.find(s => s.id === this.selectedSetId) || null;
    if (this.selectedSetId) this.loadZones();
  }

  createDelimSet(): void {
    if (!this.newSetName.trim()) return;
    this.delimService.createDelimitationSet({
      organization_id: this.selectedOrgId,
      version_name: this.newSetName.trim(),
      effective_year: this.newSetYear
    }).subscribe({
      next: () => {
        this.showNewSetForm = false;
        this.newSetName = '';
        this.loadDelimSets();
        this.toastService.show('Delimitation set created.', { class: 'bg-success', title: 'Created' });
      },
      error: (err) => this.toastService.show(err.message, { class: 'bg-danger', title: 'Error' })
    });
  }

  async promoteSet(set: any): Promise<void> {
    const ok = await this.confirmDialog.ask({
      title: 'Make this version active?',
      subject: set.version_name,
      message: 'The version that is active now will be archived.',
      confirmText: 'Make active',
      danger: false,
    });
    if (!ok) return;
    this.delimService.updateDelimitationSet({ id: set.id, status: 'ACTIVE' }).subscribe({
      next: () => {
        this.loadDelimSets();
        this.toastService.show('Set promoted to ACTIVE.', { class: 'bg-success', title: 'Status Updated' });
      },
      error: (err) => this.toastService.show(err.message, { class: 'bg-danger', title: 'Error' })
    });
  }

  archiveSet(set: any): void {
    this.delimService.updateDelimitationSet({ id: set.id, status: 'ARCHIVED' }).subscribe({
      next: () => {
        this.loadDelimSets();
        this.toastService.show('Set archived.', { class: 'bg-warning', title: 'Archived' });
      }
    });
  }

  cloneSet(set: any): void {
    const name = prompt('New version name:', `${set.version_name}_copy`);
    if (!name) return;
    this.delimService.cloneDelimitationSet(set.id, name).subscribe({
      next: () => {
        this.loadDelimSets();
        this.toastService.show('Set cloned as DRAFT.', { class: 'bg-success', title: 'Cloned' });
      },
      error: (err) => this.toastService.show(err.message, { class: 'bg-danger', title: 'Error' })
    });
  }

  async deleteSet(set: any): Promise<void> {
    const ok = await this.confirmDialog.ask({
      title: 'Delete this delimitation version?',
      subject: set.version_name,
      message: 'This cannot be undone.',
    });
    if (!ok) return;
    this.delimService.deleteDelimitationSet(set.id).subscribe({
      next: () => {
        if (this.selectedSetId === set.id) {
          this.selectedSetId = '';
          this.selectedSet = null;
          this.zones = [];
        }
        this.loadDelimSets();
        this.toastService.show('Set deleted.', { class: 'bg-success', title: 'Deleted' });
      },
      error: (err) => this.toastService.show(err.message, { class: 'bg-danger', title: 'Error' })
    });
  }

  // ─── Zones ────────────────────────────────────────────────────────────────
  loadZones(): void {
    this.zonesLoading = true;
    this.delimService.getElectoralZones(this.selectedSetId).subscribe({
      next: (z) => { this.zones = z; this.zonesLoading = false; },
      error: () => { this.zonesLoading = false; this.loadFailed('zones'); }
    });
  }

  private loadFailed(what: string): void {
    this.toastService.show(`Could not load ${what}. Refresh the page to try again.`, { class: 'bg-danger', title: 'Error' });
  }

  get rootZones(): any[] {
    return this.zones.filter(z => !z.parent_zone_id);
  }

  getChildZones(parentId: string): any[] {
    return this.zones.filter(z => z.parent_zone_id === parentId);
  }

  getZoneTypeLabel(type: string): string {
    return this.zoneTypes.find(t => t.value === type)?.label || type;
  }

  createZone(): void {
    if (!this.newZoneName.trim() || !this.newZoneType) return;
    this.delimService.createElectoralZone({
      delimitation_set_id: this.selectedSetId,
      organization_id: this.selectedOrgId,
      name: this.newZoneName.trim(),
      zone_type: this.newZoneType,
      parent_zone_id: this.newZoneParentId || undefined,
      seat_count: this.newZoneSeatCount || undefined,
    }).subscribe({
      next: () => {
        this.showNewZoneForm = false;
        this.newZoneName = '';
        this.newZoneType = '';
        this.newZoneParentId = '';
        this.newZoneSeatCount = null;
        this.loadZones();
        this.toastService.show('Zone created.', { class: 'bg-success', title: 'Created' });
      },
      error: (err) => this.toastService.show(err.message, { class: 'bg-danger', title: 'Error' })
    });
  }

  async deleteZone(zone: any): Promise<void> {
    const ok = await this.confirmDialog.ask({ title: 'Delete this zone?', subject: zone.name });
    if (!ok) return;
    this.delimService.deleteElectoralZone(zone.id).subscribe({
      next: () => {
        this.loadZones();
        this.toastService.show('Zone deleted.', { class: 'bg-success', title: 'Deleted' });
      },
      error: (err) => this.toastService.show(err.message, { class: 'bg-danger', title: 'Error' })
    });
  }

  // ─── Village Assignment ───────────────────────────────────────────────────
  openVillageAssignment(zone: any): void {
    this.assigningZoneId = zone.id;
    this.selectedVillageIds.clear();
    if (this.selectedOrg?.taluka_id) {
      this.loadUnassignedVillages(this.selectedOrg.taluka_id);
    }
  }

  closeVillageAssignment(): void {
    this.assigningZoneId = null;
    this.unassignedVillages = [];
    this.selectedVillageIds.clear();
  }

  loadUnassignedVillages(talukaId: string): void {
    this.villagesLoading = true;
    this.delimService.getUnassignedVillages(this.selectedSetId, talukaId).subscribe({
      next: (v) => { this.unassignedVillages = v; this.villagesLoading = false; },
      error: () => { this.villagesLoading = false; this.loadFailed('villages'); }
    });
  }

  toggleVillage(id: string): void {
    if (this.selectedVillageIds.has(id)) {
      this.selectedVillageIds.delete(id);
    } else {
      this.selectedVillageIds.add(id);
    }
  }

  assignSelectedVillages(): void {
    if (!this.assigningZoneId || this.selectedVillageIds.size === 0) return;
    const ids = Array.from(this.selectedVillageIds);
    this.delimService.assignVillagesToZone(this.assigningZoneId, ids, this.selectedSetId).subscribe({
      next: () => {
        this.toastService.show(`${ids.length} village(s) assigned.`, { class: 'bg-success', title: 'Assigned' });
        this.closeVillageAssignment();
        this.loadZones();
      },
      error: (err) => this.toastService.show(err.message, { class: 'bg-danger', title: 'Error' })
    });
  }

  removeVillage(zone: any, villageId: string): void {
    this.delimService.removeVillageFromZone(zone.id, villageId, this.selectedSetId).subscribe({
      next: () => {
        this.loadZones();
        this.toastService.show('Village removed.', { class: 'bg-success', title: 'Removed' });
      }
    });
  }

  // ─── Elections ────────────────────────────────────────────────────────────
  loadElections(): void {
    this.electionsLoading = true;
    this.electionService.getElections(this.selectedOrgId).subscribe({
      next: (e) => { this.elections = e; this.electionsLoading = false; },
      error: () => { this.electionsLoading = false; this.loadFailed('elections'); }
    });
  }

  createElection(): void {
    if (!this.newElectionName.trim() || !this.newElectionDelimSetId) return;
    this.electionService.createElection({
      name: this.newElectionName.trim(),
      year: this.newElectionYear,
      organization_id: this.selectedOrgId,
      delimitation_set_id: this.newElectionDelimSetId
    }).subscribe({
      next: () => {
        this.showNewElectionForm = false;
        this.newElectionName = '';
        this.newElectionDelimSetId = '';
        this.loadElections();
        this.toastService.show('Election created.', { class: 'bg-success', title: 'Created' });
      },
      error: (err) => this.toastService.show(err.message, { class: 'bg-danger', title: 'Error' })
    });
  }

  async deleteElection(election: any): Promise<void> {
    const ok = await this.confirmDialog.ask({ title: 'Delete this election?', subject: election.name });
    if (!ok) return;
    this.electionService.deleteElection(election.id).subscribe({
      next: () => {
        this.loadElections();
        this.toastService.show('Election deleted.', { class: 'bg-success', title: 'Deleted' });
      },
      error: (err) => this.toastService.show(err.message, { class: 'bg-danger', title: 'Error' })
    });
  }

  get activeDelimSets(): any[] {
    return this.delimSets.filter(s => s.status === 'ACTIVE' || s.status === 'DRAFT');
  }
}
