import { AfterViewInit, Component, ElementRef, Inject, OnDestroy, PLATFORM_ID, ViewChild } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { TPipe } from 'src/app/common/i18n/t.pipe';

declare const bootstrap: any;
// Cropper.js is loaded as a global script (angular.json).
declare const Cropper: any;

/**
 * The crop step for a photo field. open() shows the dialog and resolves with the cropped
 * photo at the poster's size, or null if the visitor closes it (Cancel, Escape, outside, ×).
 */
@Component({
  selector: 'app-poster-crop-dialog',
  standalone: true,
  imports: [TPipe],
  template: `
    <div #dlg class="modal fade" id="imageCropper" tabindex="-1" aria-labelledby="imageCropperLabel" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content">
          <div class="modal-header">
            <h2 class="modal-title h5" id="imageCropperLabel">{{ 'Adjust the photo' | t }}</h2>
            <button type="button" class="btn-close" data-bs-dismiss="modal" [attr.aria-label]="'Close' | t"></button>
          </div>
          <div class="modal-body">
            <p class="text-muted mb-3">{{ 'Move the photo to choose the part shown on the poster.' | t }}</p>
            <img #img id="imageToCropped" [alt]="'The photo to adjust' | t" class="w-100">
          </div>
          <div class="modal-footer">
            <button class="btn btn-outline-secondary" type="button" data-bs-dismiss="modal">{{ 'Cancel' | t }}</button>
            <button class="btn btn-success" type="button" (click)="use()">
              <i class="fa fa-check me-1" aria-hidden="true"></i> {{ 'Use this photo' | t }}
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`.modal { font-size: 16px; } .modal-title { font-size: 20px; } .modal-footer .btn { min-height: 48px; font-size: 16px; border-radius: 0.75rem; } .btn-success { background: #13773a; border-color: #13773a; }`],
})
export class PosterCropDialogComponent implements AfterViewInit, OnDestroy {
  @ViewChild('dlg') private dlg!: ElementRef<HTMLElement>;
  @ViewChild('img') private img!: ElementRef<HTMLImageElement>;
  private modal: any;
  private cropper: any = null;
  private size = { w: 800, h: 800 };
  private resolve?: (photo: string | null) => void;
  private focusBack: HTMLElement | null = null;

  constructor(@Inject(PLATFORM_ID) private platformId: object) {}

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const el = this.dlg.nativeElement;
    this.modal = new bootstrap.Modal(el, { focus: true, keyboard: true });
    el.addEventListener('hidden.bs.modal', () => {
      this.cropper?.destroy();
      this.cropper = null;
      this.finish(null); // closed without "Use this photo"
      const back = this.focusBack;
      this.focusBack = null;
      if (back?.isConnected) back.focus({ preventScroll: true });
    });
  }

  /** Show the photo to crop to w × h (the photo's size on the poster). */
  open(src: string, w: number, h: number): Promise<string | null> {
    this.finish(null);
    this.size = { w, h };
    this.focusBack = document.activeElement as HTMLElement | null;
    this.modal.show();
    this.cropper?.destroy();
    this.cropper = new Cropper(this.img.nativeElement, {
      scalable: true,
      viewMode: 3,
      autoCropArea: 1, // the crop area starts over the whole photo
      dragMode: 'move', // drag the photo, not the crop box
      responsive: true,
      cropBoxResizable: false,
      minCropBoxWidth: 320,
      minCropBoxHeight: 320,
      minContainerWidth: 320,
      minContainerHeight: 320,
      aspectRatio: w / h,
    });
    this.cropper.replace(src);
    return new Promise((resolve) => (this.resolve = resolve));
  }

  use(): void {
    if (!this.cropper) return;
    const { w, h } = this.size;
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    out.getContext('2d')!.drawImage(this.cropper.getCroppedCanvas(), 0, 0, w, h);
    this.finish(out.toDataURL('image/png'));
    this.modal.hide();
  }

  private finish(photo: string | null): void {
    const resolve = this.resolve;
    this.resolve = undefined;
    resolve?.(photo);
  }

  ngOnDestroy(): void {
    this.finish(null);
    this.cropper?.destroy();
    try { this.modal?.hide(); this.modal?.dispose(); } catch { /* already gone */ }
  }
}
