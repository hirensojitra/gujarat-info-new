import { Inject, Injectable, NgZone, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { BehaviorSubject, Observable } from 'rxjs';
import { distinctUntilChanged } from 'rxjs/operators';

/** Work shorter than this never shows the loader, so quick requests don't flash the screen. */
const SHOW_DELAY_MS = 250;
/** Once shown, the loader stays at least this long, so it doesn't blink. */
const MIN_VISIBLE_MS = 300;
/**
 * After the last piece of work ends, wait this long before hiding: a page starts
 * loading its data just after its navigation ends, and the loader should stay
 * on across that gap instead of hiding and coming back.
 */
const HIDE_GRACE_MS = 150;

/**
 * The full-screen loader. Shown while a page is opening or any work is running,
 * hidden once all of it has finished.
 *
 * - show() / hide(): one piece of work (the HTTP interceptor calls these for
 *   requests). Every show() needs exactly one hide(), on success and on failure.
 * - startNavigation() / endNavigation(): a page change (the app shell calls these).
 */
@Injectable({
  providedIn: 'root',
})
export class LoaderService {
  private readonly visibleSubject = new BehaviorSubject<boolean>(false);
  readonly visible$: Observable<boolean> = this.visibleSubject.pipe(distinctUntilChanged());
  /** Older name, kept for existing templates. */
  readonly showLoader$ = this.visible$;

  private tasks = 0;
  private navigating = false;
  private shownAt = 0;
  private showTimer: ReturnType<typeof setTimeout> | null = null;
  private hideTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly isBrowser: boolean;

  constructor(@Inject(PLATFORM_ID) platformId: object, private zone: NgZone) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  /** Start one piece of work. The argument is ignored; kept for existing callers. */
  show(_kind?: number): void {
    this.tasks++;
    this.update();
  }

  /** Finish one piece of work started with show(). */
  hide(): void {
    if (this.tasks > 0) this.tasks--;
    this.update();
  }

  startNavigation(): void {
    this.navigating = true;
    this.update();
  }

  endNavigation(): void {
    this.navigating = false;
    this.update();
  }

  private get busy(): boolean {
    return this.navigating || this.tasks > 0;
  }

  private update(): void {
    // Never on the server: the rendered page must not include a loader.
    if (!this.isBrowser) return;

    if (this.busy) {
      this.clearHideTimer();
      if (!this.visibleSubject.value && !this.showTimer) {
        this.showTimer = setTimeout(() => {
          this.showTimer = null;
          if (this.busy) this.setVisible(true);
        }, SHOW_DELAY_MS);
      }
      return;
    }

    // Idle: a loader that was about to appear never does.
    this.clearShowTimer();
    if (this.visibleSubject.value && !this.hideTimer) {
      const shownFor = Date.now() - this.shownAt;
      const wait = Math.max(HIDE_GRACE_MS, MIN_VISIBLE_MS - shownFor);
      this.hideTimer = setTimeout(() => {
        this.hideTimer = null;
        if (!this.busy) this.setVisible(false);
      }, wait);
    }
  }

  private setVisible(visible: boolean): void {
    if (visible) this.shownAt = Date.now();
    // Timers fire inside Angular's zone, so the screen updates on its own.
    this.zone.run(() => this.visibleSubject.next(visible));
  }

  private clearShowTimer(): void {
    if (this.showTimer) {
      clearTimeout(this.showTimer);
      this.showTimer = null;
    }
  }

  private clearHideTimer(): void {
    if (this.hideTimer) {
      clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
  }
}
