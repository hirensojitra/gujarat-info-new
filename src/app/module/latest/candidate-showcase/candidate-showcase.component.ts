import { Component, OnInit, ChangeDetectorRef, ViewChild, ElementRef, AfterViewInit, OnDestroy, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { ElectionService } from 'src/app/common/services/election.service';
import { GraphOrganizationService } from 'src/app/common/services/graph-organization.service';
import { environment } from 'src/environments/environment';

declare const Masonry: any;

@Component({
  selector: 'app-candidate-showcase',
  templateUrl: './candidate-showcase.component.html',
  styleUrls: ['./candidate-showcase.component.scss']
})
export class CandidateShowcaseComponent implements OnInit, AfterViewInit, OnDestroy {
  candidateId!: string;
  candidate: any;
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
    private electionService: ElectionService,
    private orgService: GraphOrganizationService,
    private cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(this.platformId);
  }

  ngOnInit(): void {
    this.routeSub = this.route.paramMap.subscribe(params => {
      this.candidateId = params.get('id')!;
      this.loadCandidate();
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

  loadCandidate(): void {
    this.loading = true;
    this.electionService.getCandidateById(this.candidateId).subscribe({
      next: (candidate) => {
        this.candidate = candidate;
        if (candidate?.organization?.id) {
          this.loadTemplates(candidate.organization.id);
        } else {
          this.loading = false;
        }
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  loadTemplates(orgId: string): void {
    this.orgService.getPosterTemplates(orgId).subscribe({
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
    const params = new URLSearchParams({ candidate_id: this.candidate.id, mode: template.role });
    return `/poster/${template.post_id}?${params}`;
  }

  getThumbnail(template: any): string {
    return this.imgUrl + template.post_id + '?quality=50';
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
