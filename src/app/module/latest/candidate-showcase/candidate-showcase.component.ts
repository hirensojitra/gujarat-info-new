import { Component, OnInit, ChangeDetectorRef, ViewChild, ElementRef, AfterViewInit, OnDestroy, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { Subscription, firstValueFrom } from 'rxjs';
import { ElectionService } from 'src/app/common/services/election.service';
import { GraphOrganizationService } from 'src/app/common/services/graph-organization.service';
import { PostDetailService } from 'src/app/common/services/post-detail.service';
import { ElectionPostDetailRestService } from 'src/app/common/services/election-post-detail-rest.service';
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
    private postDetailService: PostDetailService,
    private electionPostService: ElectionPostDetailRestService,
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
        // Filter: only active templates + image set completeness check
        this.templates = tpls.filter((t: any) => {
          if (!t.is_active) return false;

          // If template requires a specific image set, check if candidate has images for it
          if (t.required_image_set_id && this.candidate?.image_sets) {
            const candidateSet = this.candidate.image_sets.find(
              (s: any) => String(s.org_image_set_id) === String(t.required_image_set_id)
            );
            // Hide if candidate has no front image for this set
            if (!candidateSet || !candidateSet.img_front) return false;
          }

          return true;
        }).map((t: any) => ({ ...t }));
        this.loading = false;
        
        for (let tpl of this.templates) {
          this.fetchTemplateData(tpl);
        }
        
        this.cdr.detectChanges();
        this.initMasonry();
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  /** Get image URLs from the correct image set for a template */
  private getCandidateImagesForTemplate(tpl: any): { front: string | null; left: string | null; right: string | null } {
    if (tpl.required_image_set_id && this.candidate?.image_sets) {
      const set = this.candidate.image_sets.find(
        (s: any) => String(s.org_image_set_id) === String(tpl.required_image_set_id)
      );
      if (set) {
        return {
          front: set.img_front || null,
          left: set.img_left || null,
          right: set.img_right || null,
        };
      }
    }
    // Fallback to legacy
    return {
      front: this.candidate?.img_front || null,
      left: this.candidate?.img_left || null,
      right: this.candidate?.img_right || null,
    };
  }

  async fetchTemplateData(tpl: any): Promise<void> {
    if (!this.isBrowser) return;

    try {
      let post: any;
      try {
        post = await firstValueFrom(this.electionPostService.getPostById(tpl.post_id));
      } catch (e) {
        post = await firstValueFrom(this.postDetailService.getPostById(tpl.post_id));
      }

      if (!post) {
        throw new Error('Post not found');
      }

      const clonedPost = JSON.parse(JSON.stringify(post));
      const candidateData: any = { 
        ...this.candidate,
        candidate_name: this.candidate.full_name,
        candidate_roll: this.candidate.electoral_roll_name,
        candidate_mobile: this.candidate.mobile_number,
        candidate_seat: this.candidate.seat_name,
        party_name: this.candidate.political_party?.name,
        party_symbol: this.candidate.political_party?.symbol_url,
        org_name: this.candidate.organization?.name,
        org_type: this.candidate.organization?.type,
        org_district: this.candidate.organization?.district?.name,
        org_taluka: this.candidate.organization?.taluka?.name,
        org_village: this.candidate.organization?.village?.name,
        org_city: this.candidate.organization?.city?.name,
      };
      console.log(candidateData)
      clonedPost.data.forEach((element: any) => {
        const controlName = element.text?.controlName || element.image?.controlName;

        // 1. Priority: controlName variable binding
        if (controlName) {
          if (element.text) {
            switch (controlName) {
              case 'candidate_name': element.text.text = this.candidate.full_name || element.text.text; break;
              case 'candidate_roll': element.text.text = this.candidate.electoral_roll_name || element.text.text; break;
              case 'candidate_mobile': element.text.text = this.candidate.mobile_number || element.text.text; break;
              case 'candidate_seat': element.text.text = this.candidate.seat_name || element.text.text; break;
              case 'party_name': element.text.text = this.candidate.political_party?.name || element.text.text; break;
              case 'org_name': element.text.text = this.candidate.organization?.name || element.text.text; break;
              case 'org_type': element.text.text = this.candidate.organization?.type || element.text.text; break;
              case 'org_district': element.text.text = this.candidate.organization?.district?.name || element.text.text; break;
              case 'org_taluka': element.text.text = this.candidate.organization?.taluka?.name || element.text.text; break;
              case 'org_village': element.text.text = this.candidate.organization?.village?.name || element.text.text; break;
              case 'org_city': element.text.text = this.candidate.organization?.city?.name || element.text.text; break;
            }
          } else if (element.image) {
            const imgs = this.getCandidateImagesForTemplate(tpl);
            switch (controlName) {
              case 'candidate_photo': element.image.imageUrl = imgs.front || element.image.imageUrl; break;
              case 'candidate_photo_left': element.image.imageUrl = imgs.left || element.image.imageUrl; break;
              case 'candidate_photo_right': element.image.imageUrl = imgs.right || element.image.imageUrl; break;
              case 'party_symbol': element.image.imageUrl = this.candidate.political_party?.symbol_url || element.image.imageUrl; break;
            }
          }
          const boundVariables = [
            'candidate_name', 'candidate_roll', 'candidate_mobile', 'candidate_seat',
            'party_name', 'org_name', 'org_type', 'org_district', 'org_taluka', 'org_village', 'org_city',
            'candidate_photo', 'candidate_photo_left', 'candidate_photo_right', 'party_symbol'
          ];
          if (boundVariables.includes(controlName)) {
            element.editable = false;
          }
        }
        
        // 2. Fallback: Curly brace placeholder replacement {full_name}
        for (let key in candidateData) {
          const val = candidateData[key];
          if (val === undefined || val === null) continue;

          if (element.text && element.text.text) {
            element.text.text = element.text.text.replace(new RegExp(`{${key}}`, 'gi'), String(val));
          } else if (element.image && element.image.imageUrl) {
            if (element.image.imageUrl.includes(`{${key}}`)) {
              let imgPath = String(val);
              if (!imgPath.startsWith('http') && !imgPath.startsWith('data:') && !imgPath.startsWith('assets/')) {
                imgPath = environment.GraphApi + (imgPath.startsWith('/') ? '' : '/') + imgPath;
              }
              element.image.imageUrl = imgPath + '?quality=50';
            }
          }
        }

        // Final Image normalization for those that didn't use placeholders
        if (element.image && element.image.imageUrl) {
          let url = element.image.imageUrl;
          if (!url.startsWith('http') && !url.startsWith('data:') && !url.startsWith('assets/')) {
            element.image.imageUrl = environment.GraphApi + (url.startsWith('/') ? '' : '/') + url + '?quality=50';
          }
        }
      });

      if (clonedPost.backgroundurl && !clonedPost.backgroundurl.startsWith('http') && !clonedPost.backgroundurl.startsWith('data:') && !clonedPost.backgroundurl.startsWith('assets/')) {
        let bgurl = clonedPost.backgroundurl;
        clonedPost.backgroundurl = environment.GraphApi + (bgurl.startsWith('/') ? '' : '/') + bgurl;
      }

      tpl.mappedPostDetails = clonedPost;
      this.cdr.detectChanges();
    } catch (err) {
      console.error('Failed to load template data for ' + tpl.post_id, err);
    }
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
