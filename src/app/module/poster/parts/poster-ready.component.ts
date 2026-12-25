import { Component, EventEmitter, Inject, Input, OnInit, Output, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { TPipe } from 'src/app/common/i18n/t.pipe';

/**
 * Shown once the poster is made. On phones that can share files, the main action sends the
 * poster image through the share sheet (WhatsApp is one tap from there); elsewhere it is Download.
 */
@Component({
  selector: 'app-poster-ready',
  standalone: true,
  imports: [TPipe],
  template: `
    <div id="poster-ready" class="pp-ready">
      <h2 class="pp-ready-title" role="status">
        <i class="fa fa-check-circle" aria-hidden="true"></i> {{ 'Your poster is ready' | t }}
      </h2>
      @if (canShareFiles) {
        <button type="button" class="btn pp-btn-send w-100" (click)="send.emit()">
          <i class="fa fa-whatsapp me-2" aria-hidden="true"></i>{{ 'Send on WhatsApp' | t }}
        </button>
        <button type="button" class="btn pp-btn-line w-100" (click)="download.emit()">
          <i class="fa fa-download me-2" aria-hidden="true"></i>{{ downloaded ? ('Download again' | t) : ('Download' | t) }}
        </button>
      } @else {
        <button type="button" class="btn pp-btn-main w-100" (click)="download.emit()">
          <i class="fa fa-download me-2" aria-hidden="true"></i>{{ downloaded ? ('Download again' | t) : ('Download poster' | t) }}
        </button>
      }
      <button type="button" class="btn pp-btn-line w-100" (click)="edit.emit()">
        <i class="fa fa-pencil me-2" aria-hidden="true"></i>{{ 'Change details' | t }}
      </button>
      <div class="pp-ready-links">
        <button type="button" class="btn btn-link" (click)="shareLink.emit()">{{ 'Send the poster’s link on WhatsApp' | t }}</button>
        <button type="button" class="btn btn-link" (click)="startAgain.emit()">{{ 'Start again' | t }}</button>
      </div>
      @if (showFollow) {
        <p class="pp-follow">
          {{ 'New posters every day:' | t }}
          <a href="https://whatsapp.com/channel/0029VaePspU1iUxd0HOsMA1d" target="_blank" rel="noopener">{{ 'WhatsApp channel' | t }}</a>
          <span aria-hidden="true">/</span>
          <a href="https://www.facebook.com/postnew" target="_blank" rel="noopener">{{ 'Facebook page' | t }}</a>
        </p>
      }
    </div>
  `,
  styleUrls: ['./poster-buttons.scss'],
  styles: [`
    :host { display: block; }
    .pp-ready { display: flex; flex-direction: column; gap: 0.75rem; }
    .pp-ready-title {
      font-family: 'Anek Gujarati', 'Anek Devanagari', 'Hind Vadodara', 'Hind', sans-serif;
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
