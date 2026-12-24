import { Component, EventEmitter, Inject, Input, OnInit, Output, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

/**
 * Shown once the poster is made. On phones that can share files, the main action sends the
 * poster image through the share sheet (WhatsApp is one tap from there); elsewhere it is Download.
 */
@Component({
  selector: 'app-poster-ready',
  standalone: true,
  template: `
    <div id="poster-ready" class="pp-ready">
      <h2 class="pp-ready-title" role="status">
        <i class="fa fa-check-circle" aria-hidden="true"></i> તમારું પોસ્ટર તૈયાર છે
      </h2>
      @if (canShareFiles) {
        <button type="button" class="btn pp-btn-send w-100" (click)="send.emit()">
          <i class="fa fa-whatsapp me-2" aria-hidden="true"></i>WhatsApp પર મોકલો
          <span class="pp-en" lang="en">Send on WhatsApp</span>
        </button>
        <button type="button" class="btn pp-btn-line w-100" (click)="download.emit()">
          <i class="fa fa-download me-2" aria-hidden="true"></i>{{ downloaded ? 'ફરી ડાઉનલોડ કરો' : 'ડાઉનલોડ કરો' }}
        </button>
      } @else {
        <button type="button" class="btn pp-btn-main w-100" (click)="download.emit()">
          <i class="fa fa-download me-2" aria-hidden="true"></i>{{ downloaded ? 'ફરી ડાઉનલોડ કરો' : 'પોસ્ટર ડાઉનલોડ કરો' }}
          <span class="pp-en" lang="en">{{ downloaded ? 'Download again' : 'Download poster' }}</span>
        </button>
      }
      <button type="button" class="btn pp-btn-line w-100" (click)="edit.emit()">
        <i class="fa fa-pencil me-2" aria-hidden="true"></i>વિગતો બદલો
      </button>
      <div class="pp-ready-links">
        <button type="button" class="btn btn-link" (click)="shareLink.emit()">પોસ્ટરની લિંક WhatsApp પર મોકલો</button>
        <button type="button" class="btn btn-link" (click)="startAgain.emit()">ફરીથી શરૂ કરો</button>
      </div>
      @if (showFollow) {
        <p class="pp-follow">
          રોજ નવા પોસ્ટર માટે જોડાઓ:
          <a href="https://whatsapp.com/channel/0029VaePspU1iUxd0HOsMA1d" target="_blank" rel="noopener">WhatsApp ચેનલ</a>
          અને
          <a href="https://www.facebook.com/postnew" target="_blank" rel="noopener">Facebook પેજ</a>
        </p>
      }
    </div>
  `,
  styleUrls: ['./poster-buttons.scss'],
  styles: [`
    :host { display: block; }
    .pp-ready { display: flex; flex-direction: column; gap: 0.75rem; }
    .pp-ready-title {
      font-family: 'Anek Gujarati', 'Hind Vadodara', sans-serif;
      font-weight: 700; font-size: 24px; line-height: 1.2;
      color: #13773a; margin: 0 0 0.25rem;
    }
    .pp-ready-links { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.25rem; }
    .pp-ready-links .btn { min-height: 44px; padding-inline: 0; color: #1e2333; font-size: var(--pp-t-text); text-decoration: underline; text-underline-offset: 3px; }
    .pp-follow { margin: 0.5rem 0 0; padding-top: 1rem; border-top: 1px solid #e3e6ee; color: #4a5068; font-size: var(--pp-t-text); }
    .pp-follow a { font-weight: 600; color: #2d4fd6; }
  `],
})
export class PosterReadyComponent implements OnInit {
  @Input() downloaded = false;
  /** The WhatsApp channel and Facebook page links (posters with the PostNew credit). */
  @Input() showFollow = false;
  @Output() send = new EventEmitter<void>();
  @Output() download = new EventEmitter<void>();
  @Output() shareLink = new EventEmitter<void>();
  @Output() edit = new EventEmitter<void>();
  @Output() startAgain = new EventEmitter<void>();
  canShareFiles = false;

  constructor(@Inject(PLATFORM_ID) private platformId: object) {}

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      const probe = new File([new Uint8Array(1)], 'poster.png', { type: 'image/png' });
      this.canShareFiles = !!nav.share && !!nav.canShare?.({ files: [probe] });
    } catch {
      this.canShareFiles = false;
    }
  }
}
