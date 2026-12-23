import { Component, OnInit, AfterViewInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ElectionService } from 'src/app/common/services/election.service';
import { GraphOrganizationService } from 'src/app/common/services/graph-organization.service';
import { GraphElectionService } from 'src/app/common/services/graph-election.service';
import { GraphDelimitationService } from 'src/app/common/services/graph-delimitation.service';
import { ToastService } from 'src/app/common/services/toast.service';
import { environment } from 'src/environments/environment';

declare var Cropper: any;
declare const bootstrap: any;

@Component({
  selector: 'app-candidate-detail',
  templateUrl: './candidate-detail.component.html',
  styleUrls: ['./candidate-detail.component.scss']
})
export class CandidateDetailComponent implements OnInit, AfterViewInit {

  candidateForm: FormGroup;
  isNew = true;
  isSaving = false;
  isLoading = false;

  /** Set after first successful save — unlocks the photo section */
  savedId: string | null = null;

  parties: any[] = [];
  organizations: any[] = [];
  filteredOrganizations: any[] = [];
  filterOrgType = '';

  // Election/Zone selection
  elections: any[] = [];
  electoralZones: any[] = [];
  selectedElectionDelimSetId: string | null = null;

  // Photo state
  imagePreviews: { front: string | null; left: string | null; right: string | null } =
    { front: null, left: null, right: null };
  imageUploading: { front: boolean; left: boolean; right: boolean } =
    { front: false, left: false, right: false };

  // Cropper state
  cropperActive = false;
  cropperAngle: 'front' | 'left' | 'right' | null = null;
  cropperImageSrc = '';
  cropper: any;
  cropperModal: any;

  readonly backendUrl = environment.GraphApi;
  readonly CROP_RATIO = 3 / 4;

  readonly orgTypes = [
    'મહાનગર પાલિકા', 'નગર પાલિકા', 'જિલ્લા પંચાયત',
    'તાલુકા પંચાયત', 'ગ્રામ પંચાયત'
  ];

  readonly photoSlots = [
    { angle: 'front', label: 'Front', icon: 'fa-user' },
    { angle: 'left',  label: 'Left Angle', icon: 'fa-arrow-left' },
    { angle: 'right', label: 'Right Angle', icon: 'fa-arrow-right' },
  ] as const;

  // ─── Image Sets ───────────────────────────────────────────────────────────
  candidateImageSets: any[] = [];
  activeSetIndex = 0;

  get activeImageSet(): any {
    return this.candidateImageSets[this.activeSetIndex] || null;
  }

  get activeSetPreviews(): { front: string | null; left: string | null; right: string | null } {
    const s = this.activeImageSet;
    if (!s) return this.imagePreviews; // fallback to legacy
    return {
      front: s.img_front ? this.backendUrl + s.img_front : null,
      left: s.img_left ? this.backendUrl + s.img_left : null,
      right: s.img_right ? this.backendUrl + s.img_right : null,
    };
  }

  get hasImageSets(): boolean {
    return this.candidateImageSets.length > 0;
  }

  get activeSetRules(): any {
    return this.activeImageSet?.org_image_set || null;
  }

  switchSetTab(index: number): void {
    this.activeSetIndex = index;
  }

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private fb: FormBuilder,
    private electionService: ElectionService,
    private orgService: GraphOrganizationService,
    private graphElectionService: GraphElectionService,
    private delimService: GraphDelimitationService,
    private toastService: ToastService
  ) {
    this.candidateForm = this.fb.group({
      full_name: ['', Validators.required],
      electoral_roll_name: [''],
      mobile_number: ['', [Validators.required, Validators.pattern('^[0-9]{10}$')]],
      party_id: [''],
      organization_id: ['', Validators.required],
      election_id: [''],
      electoral_zone_id: [''],
      seat_index: [null],
      seat_name: [''],
      evm_index: [null],
      is_active: [true]
    });
  }

  ngOnInit(): void {
    this.loadParties();
    this.loadOrganizations();

    const id = this.route.snapshot.paramMap.get('id');
    if (id && id !== 'new') {
      this.isNew = false;
      this.savedId = id;
      this.loadCandidate(id);
    }
  }

  ngAfterViewInit(): void {
    const cropperEl = document.getElementById('candidateCropperModal');
    if (cropperEl) {
      this.cropperModal = new bootstrap.Modal(cropperEl, { focus: false, keyboard: false });
      cropperEl.addEventListener('hide.bs.modal', () => {
        if (this.cropper) {
           this.cropper.destroy();
           this.cropper = null;
        }
        this.cropperActive = false;
        this.cropperAngle = null;
        this.cropperImageSrc = '';
      });
    }
  }

  loadCandidate(id: string): void {
    this.isLoading = true;
    this.electionService.getCandidateById(id).subscribe({
      next: (c) => {
        this.candidateForm.patchValue({
          full_name: c.full_name,
          electoral_roll_name: c.electoral_roll_name || '',
          mobile_number: c.mobile_number,
          party_id: c.political_party?.id || '',
          organization_id: c.organization?.id || '',
          election_id: c.election?.id || '',
          electoral_zone_id: c.electoral_zone?.id || '',
          seat_index: c.seat_index || null,
          seat_name: c.seat_name || '',
          evm_index: c.evm_index || null,
          is_active: c.is_active
        });
        // Load elections/zones for this org
        if (c.organization?.id) this.loadElectionsForOrg(c.organization.id);
        if (c.election?.id) this.onElectionChange(c.election.id);
        // Legacy image previews (from candidate table)
        this.imagePreviews = {
          front: c.img_front ? this.backendUrl + c.img_front : null,
          left:  c.img_left  ? this.backendUrl + c.img_left  : null,
          right: c.img_right ? this.backendUrl + c.img_right : null,
        };
        // Image sets
        this.candidateImageSets = (c.image_sets || []).map((s: any) => ({ ...s }));
        this.activeSetIndex = 0;
        this.isLoading = false;
      },
      error: () => {
        this.toastService.show('Failed to load candidate.', { class: 'bg-danger', title: 'Error' });
        this.isLoading = false;
      }
    });
  }

  loadParties(): void {
    this.electionService.getParties().subscribe({
      next: (data) => { this.parties = data.filter((p: any) => p.is_active); }
    });
  }

  loadOrganizations(): void {
    this.orgService.getOrganizations().subscribe({
      next: (data) => {
        this.organizations = data;
        this.filteredOrganizations = data;
      }
    });
  }

  onOrgTypeFilter(): void {
    this.filteredOrganizations = this.filterOrgType
      ? this.organizations.filter((o: any) => o.type === this.filterOrgType)
      : this.organizations;
  }

  onOrgChange(): void {
    const orgId = this.candidateForm.get('organization_id')?.value;
    this.candidateForm.patchValue({ election_id: '', electoral_zone_id: '', seat_index: null });
    this.elections = [];
    this.electoralZones = [];
    if (orgId) this.loadElectionsForOrg(orgId);
  }

  loadElectionsForOrg(orgId: string): void {
    this.graphElectionService.getElections(orgId).subscribe({
      next: (data) => { this.elections = data; }
    });
  }

  onElectionChange(electionId: string): void {
    this.candidateForm.patchValue({ electoral_zone_id: '', seat_index: null });
    this.electoralZones = [];
    const election = this.elections.find(e => e.id === electionId);
    if (election?.delimitation_set_id) {
      this.selectedElectionDelimSetId = election.delimitation_set_id;
      this.delimService.getElectoralZones(election.delimitation_set_id).subscribe({
        next: (zones) => { this.electoralZones = zones; }
      });
    }
  }

  saveCandidate(): void {
    if (this.candidateForm.invalid) {
      this.candidateForm.markAllAsTouched();
      return;
    }
    this.isSaving = true;
    const payload = { ...this.candidateForm.value };
    ['party_id', 'organization_id', 'election_id', 'electoral_zone_id'].forEach(k => { if (!payload[k]) delete payload[k]; });
    if (!payload.seat_index) delete payload.seat_index;
    if (!payload.evm_index) delete payload.evm_index;

    if (this.isNew) {
      this.electionService.createCandidate(payload).subscribe({
        next: (created) => {
          this.isSaving = false;
          this.isNew = false;
          this.savedId = created.id;
          // Reload to get auto-provisioned image sets
          this.loadCandidate(created.id);
          this.toastService.show(
            'Profile saved! Add photos in the section below.',
            { class: 'bg-success', title: 'Registered' }
          );
        },
        error: () => {
          this.isSaving = false;
          this.toastService.show('Failed to save candidate.', { class: 'bg-danger', title: 'Error' });
        }
      });
    } else {
      this.electionService.updateCandidate({ id: this.savedId, ...payload }).subscribe({
        next: () => {
          this.isSaving = false;
          this.toastService.show('Candidate updated.', { class: 'bg-success', title: 'Saved' });
        },
        error: () => {
          this.isSaving = false;
          this.toastService.show('Failed to update candidate.', { class: 'bg-danger', title: 'Error' });
        }
      });
    }
  }

  goBack(): void {
    this.router.navigate(['/election/candidates']);
  }

  // ─── Photo / Cropper ──────────────────────────────────────────────────────

  onImageFileChange(event: any, angle: 'front' | 'left' | 'right'): void {
    const file: File = event.target.files[0];
    if (!file) return;
    if (file.type !== 'image/png') {
      this.toastService.show('PNG only (preserves transparency).', {
        class: 'bg-warning text-dark', title: 'Invalid Format'
      });
      event.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = (e: any) => {
      this.cropperImageSrc = e.target.result;
      this.cropperAngle    = angle;
      this.cropperActive   = true;
      event.target.value = '';

      if (!this.cropperModal) {
          const cropperEl = document.getElementById('candidateCropperModal');
          if (cropperEl) {
            this.cropperModal = new bootstrap.Modal(cropperEl, { focus: false, keyboard: false });
            cropperEl.addEventListener('hide.bs.modal', () => {
              if (this.cropper) {
                 this.cropper.destroy();
                 this.cropper = null;
              }
              this.cropperActive = false;
              this.cropperAngle = null;
              this.cropperImageSrc = '';
            });
          }
      }
      if (this.cropperModal) {
         this.cropperModal.show();
      }

      setTimeout(() => {
        const img = document.getElementById('candidate-cropper-img') as HTMLImageElement;
        if (this.cropper) this.cropper.destroy();
        this.cropper = new Cropper(img, {
          aspectRatio: this.CROP_RATIO,
          viewMode: 1,
          dragMode: 'move',
          autoCropArea: 1,
          responsive: true,
          guides: true,
          center: true,
          cropBoxMovable: true,
          cropBoxResizable: true,
        });
      }, 300);
    };
    reader.readAsDataURL(file);
  }

  cancelCrop(): void {
    if (this.cropperModal) {
      this.cropperModal.hide();
    }
  }

  confirmCrop(): void {
    if (!this.cropper || !this.cropperAngle || !this.savedId) return;
    const angle = this.cropperAngle;
    
    // Maintain 3:4 ratio strictly using the actual natural width
    const cropData = this.cropper.getData();
    const targetWidth = Math.round(cropData.width);
    const targetHeight = Math.round(targetWidth * (4 / 3));

    const canvas = this.cropper.getCroppedCanvas({
      width: targetWidth,
      height: targetHeight,
      fillColor: 'transparent'
    });
    canvas.toBlob((blob: any) => {
      if (!blob) return;
      const file = new File([blob], `candidate_${angle}_${Date.now()}.png`, { type: 'image/png' });
      this.cancelCrop();
      this._uploadPhoto(file, angle);
    }, 'image/png');
  }

  // --- Toolbar controls ---
  rotateCropper(degrees: number): void {
    if (this.cropper) {
      this.cropper.rotate(degrees);
    }
  }

  flipXCrop(): void {
    if (this.cropper) {
      const data = this.cropper.getData();
      this.cropper.scaleX(-data.scaleX || -1);
    }
  }

  flipYCrop(): void {
    if (this.cropper) {
      const data = this.cropper.getData();
      this.cropper.scaleY(-data.scaleY || -1);
    }
  }

  resetCrop(): void {
    if (this.cropper) {
      this.cropper.reset();
    }
  }

  private _uploadPhoto(file: File, angle: 'front' | 'left' | 'right'): void {
    const angleEnum = angle.toUpperCase() as 'FRONT' | 'LEFT' | 'RIGHT';

    // If candidate has image sets, upload to the active set
    if (this.hasImageSets && this.activeImageSet) {
      this.imageUploading[angle] = true;
      this.orgService.uploadCandidateSetImage({
        candidate_id: this.savedId!,
        org_image_set_id: this.activeImageSet.org_image_set_id,
        angle: angleEnum,
        image: file
      }).subscribe({
        next: (updated) => {
          this.imageUploading[angle] = false;
          // Update local set data
          const idx = this.candidateImageSets.findIndex((s: any) => s.id === updated.id);
          if (idx !== -1) {
            this.candidateImageSets[idx] = { ...this.candidateImageSets[idx], ...updated };
          }
          this.toastService.show(
            `${angle.charAt(0).toUpperCase() + angle.slice(1)} photo saved to "${this.activeSetRules?.label || 'Set'}"!`,
            { class: 'bg-success', title: 'Uploaded' }
          );
        },
        error: (err) => {
          this.imageUploading[angle] = false;
          this.toastService.show(err?.message || 'Upload failed.', { class: 'bg-danger', title: 'Error' });
        }
      });
    } else {
      // Legacy upload (directly to candidates table)
      const reader = new FileReader();
      reader.onload = (e: any) => this.imagePreviews[angle] = e.target.result;
      reader.readAsDataURL(file);

      this.imageUploading[angle] = true;
      this.electionService.uploadCandidateImage(this.savedId!, angle, file).subscribe({
        next: (updated) => {
          this.imageUploading[angle] = false;
          if (updated.img_front) this.imagePreviews.front = this.backendUrl + updated.img_front;
          if (updated.img_left)  this.imagePreviews.left  = this.backendUrl + updated.img_left;
          if (updated.img_right) this.imagePreviews.right = this.backendUrl + updated.img_right;
          this.toastService.show(
            `${angle.charAt(0).toUpperCase() + angle.slice(1)} photo saved!`,
            { class: 'bg-success', title: 'Uploaded' }
          );
        },
        error: () => {
          this.imageUploading[angle] = false;
          this.toastService.show('Upload failed.', { class: 'bg-danger', title: 'Error' });
        }
      });
    }
  }
}
