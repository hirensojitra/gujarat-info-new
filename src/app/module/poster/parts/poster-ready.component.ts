import { Component, EventEmitter, Input, Output } from '@angular/core';

/** Shown once the poster is made: download it, share the link, change it, or start again. */
@Component({
  selector: 'app-poster-ready',
  standalone: true,
  template: `
    <div id="poster-ready" class="pp-ready d-flex flex-column gap-2">
      <h2 class="h5 text-success text-center mb-2" role="status">
        <i class="fa fa-check-circle me-1" aria-hidden="true"></i>Your poster is ready
        <span class="d-block small" lang="gu">તમારું પોસ્ટર તૈયાર છે</span>
      </h2>
      <button type="button" class="btn btn-primary btn-lg w-100 pp-main" (click)="download.emit()">
        <i class="fa fa-download me-2" aria-hidden="true"></i>{{ downloaded ? 'Download again' : 'Download poster' }}
        <span class="d-block small" lang="gu">પોસ્ટર ડાઉનલોડ કરો</span>
      </button>
      <button type="button" class="btn btn-success w-100 pp-btn" (click)="whatsapp.emit()">
        <i class="fa fa-whatsapp me-2" aria-hidden="true"></i>Share the link on WhatsApp
      </button>
      <button type="button" class="btn btn-outline-secondary w-100 pp-btn" (click)="edit.emit()">
        <i class="fa fa-pencil me-2" aria-hidden="true"></i>Edit details
      </button>
      <div class="text-center">
        <button type="button" class="btn btn-link btn-sm text-muted pp-link" (click)="startAgain.emit()">Start again</button>
      </div>
      @if (showFollow) {
        <div class="border-top pt-3 mt-1 text-center">
          <p class="small text-muted mb-2">New posters every day / <span lang="gu">રોજ નવા પોસ્ટર</span></p>
          <div class="d-flex flex-wrap justify-content-center gap-2">
            <a class="btn btn-outline-success pp-btn d-inline-flex align-items-center" href="https://whatsapp.com/channel/0029VaePspU1iUxd0HOsMA1d" target="_blank" rel="noopener">
              <i class="fa fa-whatsapp me-2" aria-hidden="true"></i>WhatsApp channel</a>
            <a class="btn btn-outline-primary pp-btn d-inline-flex align-items-center" href="https://www.facebook.com/postnew" target="_blank" rel="noopener">
              <i class="fa fa-facebook me-2" aria-hidden="true"></i>Facebook page</a>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    :host { display: block; }
    .pp-ready { max-width: 30rem; margin-inline: auto; }
    .pp-btn, .pp-link { min-height: 44px; }
    .pp-link { padding-inline: 1rem; }
    .pp-main { min-height: 56px; font-weight: 600; }
    .pp-main .small { font-weight: 400; opacity: 0.9; }
  `],
})
export class PosterReadyComponent {
  @Input() downloaded = false;
  /** The WhatsApp channel and Facebook page links (posters with the PostNew credit). */
  @Input() showFollow = false;
  @Output() download = new EventEmitter<void>();
  @Output() whatsapp = new EventEmitter<void>();
  @Output() edit = new EventEmitter<void>();
  @Output() startAgain = new EventEmitter<void>();
}
