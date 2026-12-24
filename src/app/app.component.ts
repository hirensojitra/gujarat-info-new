import {
  Component,
  AfterViewInit,
  ChangeDetectorRef,
  OnInit,
  OnDestroy,
  HostListener
} from '@angular/core';
import { SEOService } from './common/services/seo.service';
import { LoaderService } from './common/services/loader';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
} from '@angular/router';
import { SessionService } from './common/services/session.service';
import { AuthenticationService } from './common/services/authentication.service';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

const SESSION_TIMEOUT_MINUTES = 15; // 15 minutes

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
})
export class AppComponent implements OnInit, AfterViewInit, OnDestroy {
  private destroy$ = new Subject<void>();
  private lastActivity: number = Date.now();
  private activityInterval: any;

  @HostListener('document:mousemove')
  @HostListener('document:keydown')
  @HostListener('document:click')
  onActivity() {
    this.resetActivity();
  }

  constructor(
    private seoService: SEOService,
    public loaderService: LoaderService,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private sessionService: SessionService,
    private authService: AuthenticationService
  ) {}

  ngOnInit(): void {
    this.seoService.initSEO();
    if (this.authService.isLoggedIn()) {
      this.sessionService.startSessionSync();
      this.startInactivityTimer();
    }
  }

  ngAfterViewInit(): void {
    this.router.events.pipe(takeUntil(this.destroy$)).subscribe((event) => {
      if (event instanceof NavigationStart) {
        const url = event.url;
        const isFileManagerSubRoute = url.startsWith('/file-manager/folders/') || url.startsWith('/file-manager/details/');

        if (!isFileManagerSubRoute) {
          this.loaderService.startNavigation();
        }
      } else if (
        event instanceof NavigationEnd ||
        event instanceof NavigationError ||
        // e.g. "Leave without saving?" answered with Cancel, or a guard redirect
        event instanceof NavigationCancel
      ) {
        // Always end it: a page change that redirects into a file-manager page
        // must not leave the loader on.
        this.loaderService.endNavigation();
      }
      this.cdr.detectChanges();
    });
  }

  private resetActivity(): void {
    this.lastActivity = Date.now();
  }

  private checkInactivity(): void {
    if (this.authService.isRememberMe()) {
      return; // Skip timeout if 'Remember Me' is checked
    }
    const now = Date.now();
    const elapsedMinutes = (now - this.lastActivity) / (1000 * 60);

    if (elapsedMinutes >= SESSION_TIMEOUT_MINUTES) {
      this.authService.logout();
      clearInterval(this.activityInterval);
    }
  }

  private startInactivityTimer(): void {
    this.resetActivity();
    this.activityInterval = setInterval(() => {
      this.checkInactivity();
    }, 5000); // Check every 5 seconds
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    if (this.activityInterval) {
      clearInterval(this.activityInterval);
    }
  }
}