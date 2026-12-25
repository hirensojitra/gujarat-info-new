import {
  Component,
  AfterViewInit,
  ChangeDetectorRef,
  OnInit,
  OnDestroy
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
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
})
export class AppComponent implements OnInit, AfterViewInit, OnDestroy {
  private destroy$ = new Subject<void>();

  constructor(
    private seoService: SEOService,
    public loaderService: LoaderService,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private sessionService: SessionService
  ) {}

  ngOnInit(): void {
    this.seoService.initSEO();
    this.sessionService.start();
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

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}