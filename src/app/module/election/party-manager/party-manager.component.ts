import { Component, OnInit, ElementRef, AfterViewInit, ViewChild } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ElectionService } from 'src/app/common/services/election.service';
import { ToastService } from 'src/app/common/services/toast.service';
import Cropper from 'cropperjs';
import { environment } from 'src/environments/environment';
import { ConfirmDialogService } from 'src/app/common/services/confirm-dialog.service';

declare const bootstrap: any;

@Component({
  selector: 'app-party-manager',
  templateUrl: './party-manager.component.html',
  styleUrl: './party-manager.component.scss'
})
export class PartyManagerComponent implements OnInit, AfterViewInit {
  parties: any[] = [];
  filteredParties: any[] = [];
  isLoading = true;
  searchTerm: string = '';

  partyForm: FormGroup;
  isEditing = false;
  partyModal: any;

  // Cropper setup
  cropper!: Cropper;
  cropperModal: any;
  @ViewChild('imageInput') imageInput!: ElementRef;
  isUploading = false;
  
  constructor(
    private confirmDialog: ConfirmDialogService,
    private electionService: ElectionService,
    private fb: FormBuilder,
    private el: ElementRef,
    private toastService: ToastService
  ) {
    this.partyForm = this.fb.group({
      id: [''],
      name: ['', Validators.required],
      symbol_url: [''],
      basic_info: [''],
      is_active: [true]
    });
  }

  ngOnInit(): void {
    this.loadParties();
  }

  ngAfterViewInit(): void {
    const modalEl = this.el.nativeElement.querySelector('#partyModal');
    if (modalEl) {
      this.partyModal = new bootstrap.Modal(modalEl, { backdrop: 'static', keyboard: false });
    }

    const cropperEl = this.el.nativeElement.querySelector('#cropperModal');
    if (cropperEl) {
      this.cropperModal = new bootstrap.Modal(cropperEl, { focus: false, keyboard: false, static: false });
      cropperEl.addEventListener('hide.bs.modal', () => {
        if (this.cropper) {
          this.cropper.destroy();
        }
      });
    }
  }

  loadParties(): void {
    this.isLoading = true;
    this.electionService.getParties().subscribe({
      next: (data) => {
        this.parties = data;
        this.filterParties();
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error fetching parties', err);
        this.isLoading = false;
        this.toastService.show('Could not load parties. Refresh the page to try again.', { class: 'bg-danger', title: 'Error' });
      }
    });
  }

  filterParties(): void {
    if (!this.searchTerm) {
      this.filteredParties = [...this.parties];
    } else {
      const lowerQuery = this.searchTerm.toLowerCase();
      this.filteredParties = this.parties.filter(p => 
        p.name.toLowerCase().includes(lowerQuery) || 
        (p.basic_info && p.basic_info.toLowerCase().includes(lowerQuery))
      );
    }
  }

  openModal(party?: any): void {
    this.isEditing = !!party;
    if (party) {
      this.partyForm.patchValue({
        id: party.id,
        name: party.name,
        symbol_url: party.symbol_url,
        basic_info: party.basic_info,
        is_active: party.is_active !== undefined ? party.is_active : true
      });
    } else {
      this.partyForm.reset({ is_active: true });
    }
    this.partyModal.show();
  }

  closeModal(): void {
    this.partyModal.hide();
    this.partyForm.reset({ is_active: true });
  }

  saveParty(): void {
    if (this.partyForm.invalid) {
      this.partyForm.markAllAsTouched();
      return;
    }

    const formValue = this.partyForm.value;
    const saveObservable = this.isEditing 
      ? this.electionService.updateParty(formValue)
      : this.electionService.createParty(formValue);

    saveObservable.subscribe({
      next: () => {
        this.loadParties();
        this.closeModal();
        this.toastService.show(`Party has been ${this.isEditing ? 'updated' : 'created'} successfully!`, { class: 'bg-success', title: 'Success' });
      },
      error: (err) => {
        console.error('Error saving party', err);
        this.toastService.show('Failed to save the party.', { class: 'bg-danger', title: 'Error' });
      }
    });
  }

  async confirmDelete(party: any): Promise<void> {
    const ok = await this.confirmDialog.ask({
      title: 'Delete this party?',
      subject: party.name,
      message: 'The party is deleted permanently. This cannot be undone.',
    });
    if (!ok) return;
    this.electionService.deleteParty(party.id).subscribe({
      next: () => {
        this.loadParties();
        this.toastService.show('The party has been deleted.', { class: 'bg-success', title: 'Deleted' });
      },
      error: (err) => {
        console.error('Error deleting party', err);
        this.toastService.show('The party could not be deleted. Try again.', { class: 'bg-danger', title: 'Error' });
      }
    });
  }

  toggleActive(party: any): void {
    const updatedStatus = !party.is_active;
    this.electionService.updateParty({ id: party.id, is_active: updatedStatus }).subscribe({
      next: () => {
        party.is_active = updatedStatus;
      },
      error: (err) => {
        console.error('Error updating status', err);
        party.is_active = !updatedStatus; // Revert locally
        this.toastService.show('Failed to update party status.', { class: 'bg-danger', title: 'Error' });
      }
    });
  }

  // --- Image Cropper Logic ---
  openImageCropperDialog(): void {
    if (this.imageInput && this.imageInput.nativeElement) {
      this.imageInput.nativeElement.value = '';
      this.imageInput.nativeElement.click();
    }
  }

  handleImageInputChange(event: Event): void {
    const inputElement = event.target as HTMLInputElement;
    const file = inputElement.files?.[0];
    if (file && (file.type === 'image/jpeg' || file.type === 'image/png')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const imageSrc = e.target?.result as string;
        
        // Safety check for undefined Modal due to DOM rendering delays
        if (!this.cropperModal) {
           const cropperEl = document.getElementById('cropperModal');
           if (cropperEl) {
             this.cropperModal = new bootstrap.Modal(cropperEl, { focus: false, keyboard: false });
             cropperEl.addEventListener('hide.bs.modal', () => {
               if (this.cropper) this.cropper.destroy();
             });
           }
        }
        
        if (this.cropperModal) {
           this.cropperModal.show();
        }

        const cropperElement = document.getElementById('cropper') as HTMLImageElement;
        
        // Sometimes Cropper destroys it previously, recreate cleanly
        if (this.cropper) {
           this.cropper.destroy();
        }

        this.cropper = new Cropper(cropperElement, {
          aspectRatio: 1, // 1:1 square
          scalable: true,
          viewMode: 1,
          autoCropArea: 1,
          responsive: true,
          cropBoxResizable: false,
          minCropBoxWidth: 320,
          minCropBoxHeight: 320,
        });
        this.cropper.replace(imageSrc);
      };
      reader.readAsDataURL(file);
    } else {
      this.toastService.show('Please upload a valid image file (PNG/JPG).', { class: 'bg-danger', title: 'Error' });
    }
  }

  saveCroppedImage(): void {
    if (this.cropper) {
      const croppedCanvas = this.cropper.getCroppedCanvas();
      const resizedCanvas = document.createElement('canvas');
      const resizedContext = resizedCanvas.getContext('2d')!;
      resizedCanvas.width = 300;
      resizedCanvas.height = 300;
      resizedContext.drawImage(croppedCanvas, 0, 0, 300, 300);
      const resizedImageData = resizedCanvas.toDataURL('image/png');
      
      // Patch the form
      this.partyForm.patchValue({ symbol_url: resizedImageData });
      this.cropperModal.hide();
    }
  }

  removeImage(): void {
    this.partyForm.patchValue({ symbol_url: '' });
  }

}
