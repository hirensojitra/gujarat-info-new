import { AfterViewInit, Component, ElementRef, Inject, OnDestroy, PLATFORM_ID, ViewChild } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { TPipe } from 'src/app/common/i18n/t.pipe';

declare const bootstrap: any;

/** PostNew's contact details, on the poster and latest posters pages. */
@Component({
  selector: 'app-poster-contact-dialog',
  standalone: true,
  imports: [TPipe],
  template: `
    <div #dlg class="modal fade" id="myInfo" tabindex="-1" aria-labelledby="myInfoLabel" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content">
          <div class="modal-header">
            <h2 class="modal-title h5" id="myInfoLabel">{{ 'Contact' | t }}</h2>
            <button type="button" class="btn-close" data-bs-dismiss="modal" [attr.aria-label]="'Close' | t"></button>
          </div>
          <div class="modal-body">
            <p class="h5">PostNew</p>
            <dl class="mb-0">
              <dt class="form-label">{{ 'Email' | t }}</dt>
              <dd class="mb-3"><a href="mailto:gujaratuvach@gmail.com" class="form-control text-decoration-none fw-bold">gujaratuvach&#64;gmail.com</a></dd>
              <dt class="form-label">{{ 'Mobile' | t }}</dt>
              <dd class="mb-3"><a href="tel:+919429558759" class="form-control text-decoration-none fw-bold">+919429558759</a></dd>
              <dt class="form-label">{{ 'Social media' | t }}</dt>
              <dd class="mb-0">
                <a href="https://www.facebook.com/postnew" class="btn btn-primary m-1" target="_blank" rel="noopener"><i class="fa fa-facebook me-2" aria-hidden="true"></i>Facebook</a>
                <a href="https://whatsapp.com/channel/0029VaePspU1iUxd0HOsMA1d" class="btn btn-success m-1" target="_blank" rel="noopener"><i class="fa fa-whatsapp me-2" aria-hidden="true"></i>{{ 'WhatsApp channel' | t }}</a>
              </dd>
            </dl>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`.modal, .form-control { font-size: 16px; } .h5 { font-size: 20px; } .btn { min-height: 44px; font-size: 16px; display: inline-flex; align-items: center; }`],
})
export class PosterContactDialogComponent implements AfterViewInit, OnDestroy {
  @ViewChild('dlg') private dlg!: ElementRef<HTMLElement>;
  private modal: any;
  private focusBack: HTMLElement | null = null;

  constructor(@Inject(PLATFORM_ID) private platformId: object) {}

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const el = this.dlg.nativeElement;
    this.modal = new bootstrap.Modal(el, { focus: true, keyboard: true });
    el.addEventListener('hidden.bs.modal', () => {
      const back = this.focusBack;
      this.focusBack = null;
      if (back?.isConnected) back.focus({ preventScroll: true });
    });
  }

  show(): void {
    this.focusBack = document.activeElement as HTMLElement | null;
    this.modal?.show();
  }

  ngOnDestroy(): void {
    try { this.modal?.hide(); this.modal?.dispose(); } catch { /* already gone */ }
  }
}
