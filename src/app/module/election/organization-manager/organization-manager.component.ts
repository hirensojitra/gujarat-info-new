import { Component, OnInit, ElementRef, AfterViewInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { GraphOrganizationService } from 'src/app/common/services/graph-organization.service';
import { GraphDistrictService } from 'src/app/common/services/graph-district.service';
import { GraphTalukaService } from 'src/app/common/services/graph-taluka.service';
import { GraphVillageService } from 'src/app/common/services/graph-village.service';
import { GraphCityService } from 'src/app/common/services/graph-city.service';
import { ToastService } from 'src/app/common/services/toast.service';
import { ConfirmDialogService } from 'src/app/common/services/confirm-dialog.service';

declare const bootstrap: any;

@Component({
  selector: 'app-organization-manager',
  templateUrl: './organization-manager.component.html',
  styleUrl: './organization-manager.component.scss'
})
export class OrganizationManagerComponent implements OnInit, AfterViewInit {
  organizations: any[] = [];
  filteredOrganizations: any[] = [];
  isLoading = true;

  searchTerm: string = '';
  filterOrgType: string = '';

  orgTypes = [
    'મહાનગર પાલિકા',
    'નગર પાલિકા',
    'જિલ્લા પંચાયત',
    'તાલુકા પંચાયત',
    'ગ્રામ પંચાયત'
  ];

  isEditing = false;
  orgForm: FormGroup;
  orgModal: any;

  districts: any[] = [];
  talukas: any[] = [];
  villages: any[] = [];
  cities: any[] = [];
  metroCities: any[] = [];

  constructor(
    private confirmDialog: ConfirmDialogService,
    private orgService: GraphOrganizationService,
    private districtService: GraphDistrictService,
    private talukaService: GraphTalukaService,
    private villageService: GraphVillageService,
    private cityService: GraphCityService,
    private fb: FormBuilder,
    private el: ElementRef,
    private toastService: ToastService
  ) {
    this.orgForm = this.fb.group({
      id: [''],
      name: ['', Validators.required],
      display_name: [''],
      type: ['', Validators.required],
      district_id: [''],
      taluka_id: [''],
      village_id: [''],
      city_id: [''],
      is_active: [true]
    });

    // Listen to changes on district to load talukas or cities if needed
    this.orgForm.get('district_id')?.valueChanges.subscribe(districtId => {
      if (districtId) {
        this.loadTalukas(districtId);
      } else {
        this.talukas = [];
        this.orgForm.get('taluka_id')?.setValue('');
      }
      this.buildSystemNamePreview();
    });

    // Listen to changes on taluka to load villages
    this.orgForm.get('taluka_id')?.valueChanges.subscribe(talukaId => {
      if (talukaId && this.orgForm.get('type')?.value === 'ગ્રામ પંચાયત') {
        this.loadVillages(talukaId);
      } else {
        this.villages = [];
        this.orgForm.get('village_id')?.setValue('');
      }
      this.buildSystemNamePreview();
    });
    
    // Clear relations when type changes to avoid invalid submissions
    this.orgForm.get('type')?.valueChanges.subscribe(type => {
      // Don't clear on initial patchValue when editing
      if(!this.isEditing) {
        this.orgForm.patchValue({
          district_id: '',
          taluka_id: '',
          village_id: '',
          city_id: ''
        }, { emitEvent: false });
      }
      this.buildSystemNamePreview();
    });

    // Rebuild name when village or city changes
    this.orgForm.get('village_id')?.valueChanges.subscribe(() => this.buildSystemNamePreview());
    this.orgForm.get('city_id')?.valueChanges.subscribe(() => this.buildSystemNamePreview());
  }

  /**
   * Auto-generate a system_name preview from the currently selected
   * geography + org type. Uses both English name and Gujarati gu_name.
   * e.g. "Amreli (અમરેલી) તાલુકા પંચાયત"
   */
  buildSystemNamePreview(): void {
    const type = this.orgForm.get('type')?.value;
    if (!type) {
      this.orgForm.get('name')?.setValue('', { emitEvent: false });
      return;
    }

    let locationLabel = '';
    const cityId = this.orgForm.get('city_id')?.value;
    const villageId = this.orgForm.get('village_id')?.value;
    const talukaId = this.orgForm.get('taluka_id')?.value;
    const districtId = this.orgForm.get('district_id')?.value;

    if (cityId) {
      const city = [...this.cities, ...this.metroCities].find(c => String(c.id) === String(cityId));
      if (city) locationLabel = this._getLocationName(city);
    } else if (villageId) {
      const village = this.villages.find((v: any) => String(v.id) === String(villageId));
      if (village) locationLabel = this._getLocationName(village);
    } else if (talukaId) {
      const taluka = this.talukas.find((t: any) => String(t.id) === String(talukaId));
      if (taluka) locationLabel = this._getLocationName(taluka);
    } else if (districtId) {
      const district = this.districts.find((d: any) => String(d.id) === String(districtId));
      if (district) locationLabel = this._getLocationName(district);
    }

    const systemName = locationLabel ? `${locationLabel} ${type}` : type;
    this.orgForm.get('name')?.setValue(systemName, { emitEvent: false });
  }

  /** Get the Gujarati name (gu_name), fallback to English name */
  private _getLocationName(entity: any): string {
    return entity.gu_name || entity.name || '';
  }

  ngOnInit(): void {
    this.loadOrganizations();
    this.loadDistricts();
    this.loadAllCities();
  }

  ngAfterViewInit(): void {
    const modalEl = this.el.nativeElement.querySelector('#orgModal');
    if (modalEl) {
      this.orgModal = new bootstrap.Modal(modalEl, { backdrop: 'static', keyboard: false });
    }
  }

  loadOrganizations() {
    this.isLoading = true;
    this.orgService.getOrganizations().subscribe({
      next: (data) => {
        this.organizations = data;
        this.filterOrganizations();
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error fetching organizations', err);
        this.isLoading = false;
        this.toastService.show('Could not load organizations. Refresh the page to try again.', { class: 'bg-danger', title: 'Error' });
      }
    });
  }

  filterOrganizations() {
    let temp = [...this.organizations];
    if (this.filterOrgType) {
      temp = temp.filter(o => o.type === this.filterOrgType);
    }
    if (this.searchTerm) {
      const q = this.searchTerm.toLowerCase();
      temp = temp.filter(o => o.name.toLowerCase().includes(q));
    }
    this.filteredOrganizations = temp;
  }

  loadDistricts() {
    this.districtService.getDistricts({ page: 1, limit: 1000 }).subscribe(res => {
      this.districts = res.data.getDistricts;
    });
  }

  loadTalukas(districtId: string) {
    this.talukaService.getTalukas(districtId, 1, 1000).subscribe(res => {
      this.talukas = res.data.getTalukas.filter((t: any) => !t.is_deleted);
    });
  }

  loadVillages(talukaId: string) {
    this.villageService.getVillagesByTalukaId(talukaId, { page: 1, limit: 1000 }).subscribe(res => {
      this.villages = res.data.getVillagesByTalukaId.filter((v: any) => !v.is_deleted);
    });
  }

  loadAllCities() {
    this.cityService.getCities(1, 1000).subscribe(res => {
      this.cities = res.filter((c: any) => !c.is_metro && !c.is_deleted);
      this.metroCities = res.filter((c: any) => c.is_metro && !c.is_deleted);
    });
  }

  openModal(org?: any) {
    this.isEditing = !!org;
    if (org) {
      this.orgForm.patchValue(org);
      if (org.district_id) this.loadTalukas(org.district_id);
      if (org.taluka_id) this.loadVillages(org.taluka_id);
      this.openImageSetManager(org);
    } else {
      this.orgForm.reset();
      this.editingOrg = null;
    }
    this.orgModal.show();
  }

  closeModal() {
    this.orgModal.hide();
  }

  saveOrganization() {
    if (this.orgForm.invalid) {
      this.orgForm.markAllAsTouched();
      return;
    }

    const payload = this.orgForm.value;
    // Clean up empty fields
    const cleanPayload: any = {
      name: payload.name,
      type: payload.type,
    };
    if (payload.id) cleanPayload.id = payload.id;
    if (payload.display_name) cleanPayload.display_name = payload.display_name;
    if (payload.district_id) cleanPayload.district_id = payload.district_id;
    if (payload.taluka_id) cleanPayload.taluka_id = payload.taluka_id;
    if (payload.village_id) cleanPayload.village_id = payload.village_id;
    if (payload.city_id) cleanPayload.city_id = payload.city_id;
    // is_active is only allowed in UpdateOrganizationInput, not in OrganizationInput (create)
    if (this.isEditing) {
      cleanPayload.is_active = payload.is_active !== false;
    }

    if (this.isEditing) {
      this.orgService.updateOrganization(cleanPayload).subscribe({
        next: () => {
          this.loadOrganizations();
          this.closeModal();
          this.toastService.show('Organization updated successfully.', { class: 'bg-success', title: 'Success' });
        },
        error: (err) => this.toastService.show('Update failed.', { class: 'bg-danger', title: 'Error' })
      });
    } else {
      this.orgService.createOrganization(cleanPayload).subscribe({
        next: () => {
          this.loadOrganizations();
          this.closeModal();
          this.toastService.show('Organization created.', { class: 'bg-success', title: 'Success' });
        },
        error: (err) => this.toastService.show('Creation failed.', { class: 'bg-danger', title: 'Error' })
      });
    }
  }

  async confirmDelete(org: any): Promise<void> {
    const ok = await this.confirmDialog.ask({
      title: 'Delete this organization?',
      subject: org.name,
      message: 'It is hidden from the election pages.',
    });
    if (!ok) return;
    this.orgService.deleteOrganization(org.id).subscribe({
      next: () => {
        this.loadOrganizations();
        this.toastService.show('Organization deleted.', { class: 'bg-success', title: 'Deleted' });
      },
      error: () => this.toastService.show('The organization could not be deleted. Try again.', { class: 'bg-danger', title: 'Error' }),
    });
  }

  toggleActive(org: any) {
    const newState = !org.is_active;
    this.orgService.updateOrganization({ id: org.id, is_active: newState }).subscribe({
      next: () => {
        org.is_active = newState;
        this.toastService.show(
          `${org.name} marked as ${newState ? 'Active' : 'Inactive'}.`,
          { class: newState ? 'bg-success' : 'bg-warning', title: 'Updated' }
        );
      },
      error: () => this.toastService.show('Failed to update status.', { class: 'bg-danger', title: 'Error' })
    });
  }

  // ─── Image Set Management ─────────────────────────────────────────────────
  editingOrg: any = null;
  editingOrgSets: any[] = [];
  deletedSets: any[] = [];
  showTrash = false;
  isDeletionCheckLoading = false;

  // Blocker modal
  deletionCheckResult: any = null;
  blockerSetLabel = '';
  showIncompleteOnly = false;
  blockExpandedAll = false;

  // Add/edit set form
  newSetLabel = '';
  isAddingSet = false;
  editingSetId: string | null = null;
  editingSetLabel = '';

  // Rules panel
  rulesSetId: string | null = null;

  openImageSetManager(org: any) {
    this.editingOrg = org;
    this.editingOrgSets = (org.image_sets || [])
        .filter((s: any) => !s.is_deleted)
        .map((s: any) => ({ ...s }));
    this.deletedSets = [];
    this.showTrash = false;
    this.newSetLabel = '';
    this.isAddingSet = false;
    this.editingSetId = null;
    this.rulesSetId = null;
  }

  closeImageSetManager() {
    this.editingOrg = null;
    this.editingOrgSets = [];
  }

  addImageSet() {
    if (!this.newSetLabel.trim() || !this.editingOrg) return;
    this.isAddingSet = true;
    this.orgService.addImageSet({
      organization_id: this.editingOrg.id,
      label: this.newSetLabel.trim()
    }).subscribe({
      next: (set: any) => {
        this.editingOrgSets.push({ ...set });
        this.newSetLabel = '';
        this.isAddingSet = false;
        this.toastService.show(`Image set "${set.label}" created.`, { class: 'bg-success', title: 'Created' });
        this.loadOrganizations();
      },
      error: (err: any) => {
        this.isAddingSet = false;
        this.toastService.show(`Failed: ${err.message}`, { class: 'bg-danger', title: 'Error' });
      }
    });
  }

  startRenameSet(set: any) {
    this.editingSetId = set.id;
    this.editingSetLabel = set.label;
  }

  saveSetRename(set: any) {
    if (!this.editingSetLabel.trim()) return;
    this.orgService.updateImageSet({ id: set.id, label: this.editingSetLabel.trim() }).subscribe({
      next: (updated: any) => {
        const idx = this.editingOrgSets.findIndex(s => s.id === set.id);
        if (idx !== -1) {
          this.editingOrgSets[idx] = { ...this.editingOrgSets[idx], label: updated.label };
        }
        this.editingSetId = null;
        this.toastService.show('Set renamed.', { class: 'bg-success', title: 'Updated' });
      },
      error: () => this.toastService.show('Rename failed.', { class: 'bg-danger', title: 'Error' })
    });
  }

  cancelRename() {
    this.editingSetId = null;
  }

  updateSetRules(set: any, rules: any) {
    this.orgService.updateImageSet({ id: set.id, ...rules }).subscribe({
      next: (updated: any) => {
        const idx = this.editingOrgSets.findIndex(s => s.id === set.id);
        if (idx !== -1) {
          this.editingOrgSets[idx] = { ...this.editingOrgSets[idx], ...updated };
        }
        this.rulesSetId = null;
        this.toastService.show('Rules updated.', { class: 'bg-success', title: 'Updated' });
      },
      error: () => this.toastService.show('Failed to update rules.', { class: 'bg-danger', title: 'Error' })
    });
  }

  toggleRulesPanel(set: any) {
    this.rulesSetId = this.rulesSetId === set.id ? null : set.id;
  }

  attemptDeleteSet(set: any) {
    this.isDeletionCheckLoading = true;
    this.blockerSetLabel = set.label;
    this.showIncompleteOnly = false;
    this.blockExpandedAll = false;
    this.orgService.checkSetDeletion(set.id).subscribe({
      next: (result: any) => {
        this.isDeletionCheckLoading = false;
        if (result.can_delete) {
          // Actually delete
          this.orgService.deleteImageSet(set.id).subscribe({
            next: () => {
              this.editingOrgSets = this.editingOrgSets.filter((s: any) => s.id !== set.id);
              this.toastService.show(`"${set.label}" deleted.`, { class: 'bg-success', title: 'Deleted' });
              this.loadOrganizations();
            },
            error: (err: any) => this.toastService.show(err.message, { class: 'bg-danger', title: 'Error' })
          });
        } else {
          // Show blocker modal
          this.deletionCheckResult = result;
        }
      },
      error: (err: any) => {
        this.isDeletionCheckLoading = false;
        this.toastService.show(`Check failed: ${err.message}`, { class: 'bg-danger', title: 'Error' });
      }
    });
  }

  closeBlockerModal() {
    this.deletionCheckResult = null;
  }

  get filteredBlockerCandidates(): any[] {
    if (!this.deletionCheckResult) return [];
    let list = this.deletionCheckResult.candidates || [];
    if (this.showIncompleteOnly) {
      list = list.filter((c: any) => !(c.img_front && c.img_left && c.img_right));
    }
    return list;
  }

  get displayBlockerCandidates(): any[] {
    const list = this.filteredBlockerCandidates;
    return this.blockExpandedAll ? list : list.slice(0, 5);
  }

  get blockerHasMore(): number {
    return Math.max(0, this.filteredBlockerCandidates.length - 5);
  }

  restoreSet(set: any) {
    this.orgService.restoreImageSet(set.id).subscribe({
      next: (restored: any) => {
        this.deletedSets = this.deletedSets.filter((s: any) => s.id !== set.id);
        this.editingOrgSets.push({ ...restored });
        this.toastService.show(`"${restored.label}" restored.`, { class: 'bg-success', title: 'Restored' });
        this.loadOrganizations();
      },
      error: (err: any) => this.toastService.show(`Restore failed: ${err.message}`, { class: 'bg-danger', title: 'Error' })
    });
  }

  async purgeSet(set: any): Promise<void> {
    const ok = await this.confirmDialog.ask({
      title: 'Permanently delete this photo set?',
      subject: set.label,
      message: 'All of its candidate photos are deleted too. This cannot be undone.',
      confirmText: 'Delete permanently',
    });
    if (!ok) return;
    this.orgService.purgeImageSet(set.id).subscribe({
      next: () => {
        this.deletedSets = this.deletedSets.filter((s: any) => s.id !== set.id);
        this.toastService.show(`"${set.label}" purged permanently.`, { class: 'bg-warning', title: 'Purged' });
      },
      error: (err: any) => this.toastService.show(`Purge failed: ${err.message}`, { class: 'bg-danger', title: 'Error' })
    });
  }

  getSetProgress(set: any): number {
    if (!set.total_candidate_count || set.total_candidate_count === 0) return 0;
    return Math.round((set.complete_candidate_count / set.total_candidate_count) * 100);
  }

  getProgressColor(pct: number): string {
    if (pct > 80) return 'success';
    if (pct >= 40) return 'warning';
    return 'danger';
  }

  navigateToCandidate(candidateId: string) {
    window.open(`/election/candidates/${candidateId}`, '_blank');
  }
}
