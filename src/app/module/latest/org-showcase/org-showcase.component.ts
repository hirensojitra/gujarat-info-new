import { Component, OnInit, ChangeDetectorRef, ViewChild, ElementRef, AfterViewInit, OnDestroy, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { GraphOrganizationService } from 'src/app/common/services/graph-organization.service';
import { environment } from 'src/environments/environment';

declare const Masonry: any;

@Component({
  selector: 'app-org-showcase',
  templateUrl: './org-showcase.component.html',
  styleUrls: ['./org-showcase.component.scss']
})
export class OrgShowcaseComponent implements OnInit, AfterViewInit, OnDestroy {
  orgId!: string;
  org: any;
  templates: any[] = [];
  loading = true;
  imgUrl = environment.MasterApi + '/thumb-images/';
  backendUrl = environment.GraphApi;

  @ViewChild('masonryGrid', { static: false }) masonryGridRef!: ElementRef;
  public masonryInstance: any;
  private routeSub!: Subscription;

  isBrowser: boolean;

  constructor(
    private route: ActivatedRoute,
    private orgService: GraphOrganizationService,
    private cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(this.platformId);
  }

  ngOnInit(): void {
    this.routeSub = this.route.paramMap.subscribe(params => {
      this.orgId = params.get('id')!;
      this.loadOrganization();
    });
  }

  ngAfterViewInit(): void {
    if (this.isBrowser) {
      window.addEventListener('resize', () => this.masonryInstance?.layout());
    }
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
  }

  loadOrganization(): void {
    this.loading = true;
    this.orgService.getActiveOrganizationsWithCandidates().subscribe({
      next: (orgs) => {
        this.org = orgs.find((o: any) => o.id === this.orgId) || null;
        if (this.org) {
          this.loadTemplates();
        } else {
          this.loading = false;
        }
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  loadTemplates(): void {
    this.orgService.getPosterTemplates(this.orgId).subscribe({
      next: (tpls) => {
        this.templates = tpls.filter(t => t.is_active);
        this.loading = false;
        this.cdr.detectChanges();
        this.initMasonry();
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  getPosterLink(template: any): string {
    const params = new URLSearchParams({ mode: template.role });
    return `/poster/${template.post_id}?${params}`;
  }

  getThumbnail(template: any): string {
    return this.imgUrl + template.post_id + '?quality=50';
  }

  getLocation(org: any): string {
    return org?.city?.name || org?.taluka?.name || org?.district?.name || '';
  }

  private initMasonry(): void {
    if (!this.isBrowser) return;
    setTimeout(() => {
      if (this.masonryGridRef) {
        this.masonryInstance = new Masonry(this.masonryGridRef.nativeElement, {
          itemSelector: '.masonry-box',
          percentPosition: true,
        });
      }
    }, 100);
  }
}
