import { currentApiUrl } from 'src/app/common/helpers/api-url.helper';
import { isDistrictList, placeName, placesUrl } from 'src/app/common/helpers/place.helper';
import { PAGE_STATUS } from 'src/app/common/helpers/page-status';
import { HOME_STATE } from 'src/app/common/i18n/languages';
import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  OnDestroy,
  Inject,
  makeStateKey,
  OnInit,
  PLATFORM_ID,
  Renderer2,
  ViewChild,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Title, Meta, TransferState } from '@angular/platform-browser';
import {
  ImageElement,
  PostDetails,
} from '../../common/interfaces/image-element';
import { PostDetailService } from '../../common/services/post-detail.service';
import {
  AbstractControl,
  FormBuilder,
  FormControl,
  FormGroup,
  Validators,
} from '@angular/forms';
import { SvgRectService } from '../../common/services/svg-rect.service';
import { SvgCircleService } from '../../common/services/svg-circle.service';
import { SvgEllipseService } from '../../common/services/svg-ellipse.service';
import { DevelopmentService } from '../../common/services/development.service';
import { PlatformService } from '../../common/services/platform.service';
import { HttpClient } from '@angular/common/http';
import { ToastService } from '../../common/services/toast.service';
import { LoaderService } from '../../common/services/loader';
import { BaseUrlService } from '../../common/services/baseuri.service';
import { I18n } from 'src/app/common/i18n/i18n.service';
import { SEOService } from 'src/app/common/services/seo.service';
import { isPlatformBrowser, isPlatformServer } from '@angular/common';
import { usesTextLayout } from 'src/app/common/helpers/text-layout.helper';
import { applyTextDecor, applyTextRotation, layoutTextInto, syncTextBackground, usesTextDecor } from 'src/app/common/helpers/text-render.helper';
import { environment } from 'src/environments/environment';
import { skip,
  BehaviorSubject,
  catchError,
  firstValueFrom,
  filter,
  of,
  Subscription,
  switchMap,
  take,
  tap,
  throwError,
  timeout,
} from 'rxjs';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { TrackService } from 'src/app/common/services/track.service';
import { ConfirmDialogService } from 'src/app/common/services/confirm-dialog.service';
import { PosterCropDialogComponent } from './parts/poster-crop-dialog.component';
import { PosterContactDialogComponent } from './parts/poster-contact-dialog.component';
import { PosterExportService } from './parts/poster-export.service';
import { ColorService } from 'src/app/common/services/color.service';
import { ElectionService } from '../../common/services/election.service';
import { ElectionPostDetailRestService } from 'src/app/common/services/election-post-detail-rest.service';
import {
  normalizePostTextData,
  sanitizeSvgTextAttributes,
} from 'src/app/common/helpers/svg-text-attributes.helper';
declare const bootstrap: any;
interface MatchObject {
  components: string;
}
interface Subtable {
  substitutions: { [key: string]: boolean };
  match: MatchObject[];
}

interface data {
  id: string;
  value: string;
  index: string;
  type: string;
  title: string;
  lang?: string;
  controlName?: string;
  dependency?: string;
  api?: string;
}
/** How long the server waits for the API before it sends the page without the poster. */
const SERVER_WAIT_MS = 4000;
/** How long the browser waits before it offers to try again. */
const BROWSER_WAIT_MS = 45000;

@Component({
  selector: 'app-poster',
  templateUrl: './poster.component.html',
  styleUrls: ['./poster.component.scss', './parts/poster-buttons.scss', './parts/poster-spots.scss', './parts/poster-message.scss'],
})
export class PosterComponent implements OnInit, OnDestroy {
  private readonly destroyRef = inject(DestroyRef);
  private readonly pageStatus = inject(PAGE_STATUS, { optional: true });
  /** The form's own subscriptions; replaced each time the form is rebuilt. */
  private formSubs = new Subscription();
  /** The poster before the visitor typed anything (JSON). */
  private pristine: string | null = null;
  isNotFound = false;
  isUnpublished = false;
  /** The poster couldn't be fetched (offline or a server error), which is not "not found". */
  loadFailed = false;
  /** The poster's own artwork didn't load: a poster made now would come out without it. */
  artFailed = false;
  /** ...because it is gone from the server: trying again won't help. */
  artGone = false;
  /** Still loading after a while: offer to try again. */
  slow = false;
  get problem(): 'missing' | 'unpublished' | 'failed' | null {
    if (this.loadFailed) return 'failed';
    if (this.isNotFound || this.isDeleted) return 'missing';
    return this.isUnpublished ? 'unpublished' : null;
  }
  retry(): void {
    window.location.reload();
  }
  postDetailsDefault: PostDetails | undefined;
  postDetails: PostDetails | undefined;
  imgParam: string;
  candidate_id: string | null = null;
  mode: string | null = null;
  candidateData: any = null;
  isDeleted: boolean | undefined;
  dataProccessed: boolean | undefined;
  postStatus: string | undefined = 'loading';
  dataset: data[] = [];
  apiData: { [key: string]: any[] } = {};
  selectData: {
    [key: string]: {
      lang: string;
      value: string;
      api: string;
      dependency: string;
      text: SVGAElement;
    };
  } = {};

  selectedIndex: number | null = null;
  selectedID: string | null = null;

  formData: FormGroup;

  downloaded: boolean = false;
  canDownload: boolean = false;


  selectedImage: string = '';
  baseUrl: string;
  imgUrl = environment.MasterApi + '/thumb-images/';
  @ViewChild('imageDraw') imageDraw!: ElementRef<SVGElement | HTMLElement>;

  imgModalTitle: string = '';
  isInAppBrowser: boolean = false;
  POST_DETAILS_KEY = makeStateKey<PostDetails>('postDetails');
  private readonly PROBLEM_KEY = makeStateKey<string | null>('posterProblem');
  isBrowser: boolean;
  thumbnailUrl: string | null = null;
  public showThumbnail = false;
  colors: string[] = [];
  /** True once Generate was pressed, so every missing field shows its message. */
  submitted = false;
  /** What was typed before the poster was made, for "Edit details". */
  private lastValues: { [key: string]: any } | null = null;
  @ViewChild(PosterCropDialogComponent) private cropDialog!: PosterCropDialogComponent;
  @ViewChild(PosterContactDialogComponent) contactDialog?: PosterContactDialogComponent;
  constructor(
    private route: ActivatedRoute,
    private titleService: Title,
    private metaService: Meta,
    private PS: PostDetailService,
    private renderer: Renderer2,
    private Rect: SvgRectService,
    private Circle: SvgCircleService,
    private Ellipse: SvgEllipseService,
    private commonService: DevelopmentService,
    private fb: FormBuilder,
    private platformService: PlatformService,
    private http: HttpClient,
    private toastService: ToastService,
    private loaderService: LoaderService,
    private elementRef: ElementRef,
    private baseUrlService: BaseUrlService,
    private seoService: SEOService,
    private i18n: I18n,
    @Inject(PLATFORM_ID) private platformId: Object,
    private transferState: TransferState,
    private trackService: TrackService,
    private colorService: ColorService,
    private electionService: ElectionService,
    private electionPostService: ElectionPostDetailRestService,
    private confirmDialog: ConfirmDialogService,
    private posterExport: PosterExportService
  ) {
    this.formData = this.fb.group({});
    this.baseUrl = this.baseUrlService.getBaseUrl();
    this.isBrowser = isPlatformBrowser(this.platformId);
  }

  private readonly stateChanged = toObservable(this.i18n.state).pipe(skip(1), takeUntilDestroyed());

  ngOnDestroy(): void {
    this.formSubs.unsubscribe();
  }

  async ngOnInit(): Promise<void> {
    // --- 1) SERVER: init SEO, set defaults, fetch post, then override via changeMetadataDynamically() ---
    if (isPlatformServer(this.platformId)) {
      // 1a) kick off any default SEO (fonts, baseline tags, etc)
      await this.seoService.initSEO();

      // The route's own title and picture stay until the poster is found.

      // 1b) read the :img param once
      const params = await firstValueFrom(this.route.paramMap);
      const id = params.get('img');
      if (id) {
        try {
          this.postDetailsDefault = await firstValueFrom(this.findPost(id).pipe(timeout(SERVER_WAIT_MS)));
        } catch (err: any) {
          // Not found, or the API is stuck: send the page anyway. The browser asks again.
          console.error(`Poster ${id} not rendered on the server:`, err?.status || err?.name || err);
          if (err?.status === 404) this.isNotFound = true;
          // Google comes back later instead of listing an empty page.
          else this.answer(503);
        }
        const post = this.postDetailsDefault;
        if (post) {
          this.isDeleted = post.deleted;
          this.isUnpublished = !post.published;
        }
        if (post && !this.problem) {
          normalizePostTextData(post);
          // now override all SEO tags with the actual post data
          await this.changeMetadataDynamically();
          // stash for the browser to hydrate
          this.transferState.set(this.POST_DETAILS_KEY, post);
        }
        if (this.problem) {
          this.answer(404);
          this.transferState.set(this.PROBLEM_KEY, this.problem);
        }
      }

      // done—no need to run the client pipeline on server
      return;
    }

    // --- 2) BROWSER: reuse TransferState + RxJS load & render pipeline ---
    if (this.isBrowser) {
      this.stateChanged.subscribe(() => this.newPlaces());
      const slowTimer = setTimeout(() => (this.slow = true), 12000);
      this.destroyRef.onDestroy(() => clearTimeout(slowTimer));
      // hydrate from TransferState if present. The first drawing has to match the server's page:
      // anything else would show beside it for a while.
      const problem = this.transferState.get(this.PROBLEM_KEY, null);
      this.transferState.remove(this.PROBLEM_KEY);
      if (problem === 'unpublished') this.isUnpublished = true;
      else if (problem) this.isNotFound = true;
      const saved = this.transferState.get(this.POST_DETAILS_KEY, null as any);
      if (saved) {
        this.postDetailsDefault = normalizePostTextData(saved);
        this.transferState.remove(this.POST_DETAILS_KEY);
      }
      await new Promise((drawn) => setTimeout(drawn));
      this.detectInAppBrowser();
      await this.seoService.initSEO();

      this.route.paramMap
        .pipe(
          tap((params) => {
            this.imgParam = params.get('img')!;
            this.candidate_id = this.route.snapshot.queryParams['candidate_id'];
            this.mode = this.route.snapshot.queryParams['mode'];
            this.postStatus = 'loading';
          }),
          switchMap((params) => {
            const id = params.get('img')!;
            if (this.candidate_id) {
              return this.electionService.getCandidateById(this.candidate_id).pipe(
                tap(cand => this.candidateData = cand),
                switchMap(() => {
                  if (
                    this.postDetailsDefault &&
                    !this.postDetailsDefault.deleted &&
                    this.postDetailsDefault.published
                  ) {
                    return of(this.postDetailsDefault);
                  }
                  return this.findPost(id);
                }),
                timeout(BROWSER_WAIT_MS)
              );
            }
            if (
              this.postDetailsDefault &&
              !this.postDetailsDefault.deleted &&
              this.postDetailsDefault.published
            ) {
              return of(this.postDetailsDefault);
            }
            return this.findPost(id).pipe(timeout(BROWSER_WAIT_MS));
          }),
          tap((post) => {
            this.postDetailsDefault = normalizePostTextData(post);
            this.isDeleted = post.deleted;
            this.postStatus = post.deleted
              ? 'This image has been deleted'
              : !post.published
              ? 'This image is not published'
              : 'loading';
            this.isUnpublished = !post.published;
            this.isNotFound = false;
            if (!post.deleted && post.published) {
              this.changeMetadataDynamically();
              this.setupThumbnail();
            }
          }),
          switchMap((post) => {
            if (!this.isInAppBrowser && !post.deleted && post.published) {
              return this.getPostById();
            }
            return of(null);
          }),
          catchError((err) => {
            const status = err?.status;
            if (status === 0 || status === 429 || status >= 500 || err?.networkError || err?.name === 'TimeoutError') this.loadFailed = true;
            else this.isNotFound = true;
            console.error('Error fetching post:', err);
            this.postStatus = 'Error loading image';
            return of(null);
          }),
          takeUntilDestroyed(this.destroyRef)
        )
        .subscribe();

    }
  }

  /** Election posters first, then the regular ones. */
  private findPost(id: string) {
    return this.electionPostService.getPostById(id, true).pipe(catchError((first) =>
      this.PS.getPostById(id, true).pipe(
        // "Not here" only counts if the election posters answered too.
        catchError((err) => throwError(() => (err?.status === 404 && first?.status !== 404 ? first : err)))
      )
    ));
  }

  private answer(code: number): void {
    if (this.pageStatus) this.pageStatus.code = code;
    this.metaService.updateTag({ name: 'robots', content: 'noindex' });
  }

  /** What the page shows first: the poster as it was made, before the drawing is ready. */
  get preview(): PostDetails | null {
    const post = this.postDetailsDefault;
    return post && !this.postDetails && !this.problem && !post.deleted && post.published ? post : null;
  }
  /** The poster to show others like. Not on a candidate's own link, or an unlisted poster. */
  get moreFor(): string {
    const post: any = this.postDetailsDefault;
    const listed = post?.info_show && post.published && !post.deleted && !this.problem;
    return listed && !this.route.snapshot.queryParams['candidate_id'] ? String(post.id) : '';
  }
  previewUrl(id: string): string {
    return `${this.imgUrl}${id}?quality=100`;
  }

  private async setupThumbnail() {
    if (!this.postDetailsDefault) return;
    // construct the URL
    this.thumbnailUrl = this.previewUrl(String(this.postDetailsDefault.id));
    if (this.isBrowser) {
      try {
        const known = localStorage.getItem(this.colorKey());
        if (known && /^#[0-9a-f]{6}$/i.test(known)) this.fieldColor = known;
      } catch {}
    }
    this.showThumbnail = true;
  }
  detectInAppBrowser() {
    const userAgent = navigator.userAgent || navigator.vendor;
    if (
      /FBAN|FBAV|Instagram|Twitter|Snapchat|WhatsApp|Messenger|Line/i.test(
        userAgent
      )
    ) {
      this.isInAppBrowser = true;
    }
  }
  openInBrowser() {
    const currentUrl = window.location.href;
    const intentUrl = `intent://${currentUrl.replace(
      /^https?:\/\//,
      ''
    )}#Intent;scheme=https;package=com.android.chrome;end;`;
    window.location.href = intentUrl;
  }
  async changeMetadataDynamically(): Promise<void> {
    const {
      title = 'Default Title',
      info = 'Default Description',
      backgroundurl = 'https://api.postnew.in/api/v1/img/uploads/wLmyK',
      id = 'defaultID',
    } = this.postDetailsDefault || {};
    const author = 'PostNew';
    const siteName = 'PostNew';
    const imageUrl = `${this.imgUrl}${id}`;
    const postUrl = `https://www.postnew.in/poster/${id}`;

    // Set the document title and description
    this.titleService.setTitle(this.titleForGoogle(title));
    this.metaService.updateTag({ name: 'description', content: this.describeForGoogle(info) });

    // Open Graph metadata
    this.metaService.updateTag({ property: 'og:title', content: title });
    this.metaService.updateTag({ property: 'og:description', content: info });
    this.metaService.updateTag({ property: 'og:image', content: imageUrl });
    this.metaService.updateTag({ property: 'og:type', content: 'website' });
    // The site's own share picture has a fixed size; posters come in many.
    this.metaService.removeTag('property="og:image:width"');
    this.metaService.removeTag('property="og:image:height"');
    this.metaService.updateTag({ property: 'og:image:alt', content: title });
    this.metaService.updateTag({ property: 'og:site_name', content: siteName });

    // Additional article-specific Open Graph tags
    this.metaService.updateTag({ property: 'article:author', content: author });

    // Twitter metadata
    this.metaService.updateTag({
      property: 'twitter:card',
      content: 'summary_large_image',
    });
    this.metaService.updateTag({ property: 'twitter:url', content: postUrl });
    this.metaService.updateTag({ property: 'twitter:title', content: title });
    this.metaService.updateTag({
      property: 'twitter:description',
      content: info,
    });
    this.metaService.updateTag({
      property: 'twitter:image',
      content: imageUrl,
    });

    // Its one address in this language, and in the others; also og:url and og:locale
    this.seoService.updateCanonical(postUrl);
  }

  /** What the visitor can put on the poster. */
  private get fillable(): { name: boolean; photo: boolean } {
    const items: any[] = this.postDetailsDefault?.data ?? [];
    return { name: items.some((i) => i.editable && i.text), photo: items.some((i) => i.editable && i.image) };
  }

  /** The poster's title, and that a name and photo can be added. Link previews keep the bare title. */
  private titleForGoogle(title: string): string {
    const { name, photo } = this.fillable;
    const plain = title.trim();
    // Google cuts long titles.
    if (plain.length > 45 || !name) return `${plain} | PostNew`;
    const values = { title: plain };
    const saysPoster = /poster|પોસ્ટર|पोस्टर/i.test(plain);
    const full = !photo
      ? this.i18n.t('{title}: poster with name', values)
      : saysPoster
        ? this.i18n.t('{title}: add a name and photo', values)
        : this.i18n.t('{title}: poster with name and photo', values);
    return `${full} | PostNew`;
  }

  private describeForGoogle(info: string): string {
    const { name, photo } = this.fillable;
    const plain = (info || '').trim();
    if (plain.length > 110 || !name) return plain;
    const how = photo ? this.i18n.t('Add a name and photo and download the poster.') : this.i18n.t('Add a name and download the poster.');
    return !plain ? how : `${plain}${/[.!?।…]$/.test(plain) ? '' : '.'} ${how}`;
  }

  async getPostById(): Promise<void> {
    const post: PostDetails = this.postDetailsDefault;
    if (!post) return;
    try {
      this.postDetails = post;
      this.isDeleted = post.deleted;
      if (this.isBrowser && !post.deleted && this.imgParam) this.PS.countStep(this.imgParam, 'open');
      if (!post.deleted) {
        this.postStatus = 'loading';
        // 1) Synchronous Phase: Lock and Replace bound variables
        // In 'campaigner' mode, only lock candidate-specific fields — selects & org fields remain editable
        const alwaysLockedVars = [
          'candidate_name', 'candidate_roll', 'candidate_mobile', 'candidate_seat',
          'party_name', 'party_symbol',
          'candidate_photo', 'candidate_photo_left', 'candidate_photo_right'
        ];
        const campaignerEditableVars = [
          'org_name', 'org_type', 'org_district', 'org_taluka', 'org_village', 'org_city'
        ];
        const boundVariables = this.mode === 'campaigner'
          ? alwaysLockedVars
          : [...alwaysLockedVars, ...campaignerEditableVars];

        for (const item of post.data) {
          const controlName = item.text?.controlName || item.image?.controlName;

          if (controlName && boundVariables.includes(controlName)) {
            item.editable = false; // Lock immediately

            if (this.candidate_id && this.candidateData) {
              // Text Replacement
              if (item.text) {
                switch (controlName) {
                  case 'candidate_name': item.text.text = this.candidateData.full_name || item.text.text; break;
                  case 'candidate_roll': item.text.text = this.candidateData.electoral_roll_name || item.text.text; break;
                  case 'candidate_mobile': item.text.text = this.candidateData.mobile_number || item.text.text; break;
                  case 'candidate_seat': item.text.text = this.candidateData.seat_name || item.text.text; break;
                  case 'party_name': item.text.text = this.candidateData.political_party?.name || item.text.text; break;
                  case 'org_name': item.text.text = this.candidateData.organization?.name || item.text.text; break;
                  case 'org_type': item.text.text = this.candidateData.organization?.type || item.text.text; break;
                  case 'org_district': item.text.text = this.candidateData.organization?.district?.name || item.text.text; break;
                  case 'org_taluka': item.text.text = this.candidateData.organization?.taluka?.name || item.text.text; break;
                  case 'org_village': item.text.text = this.candidateData.organization?.village?.name || item.text.text; break;
                  case 'org_city': item.text.text = this.candidateData.organization?.city?.name || item.text.text; break;
                }
              }

              // Image Sync Reference
              if (item.image) {
                switch (controlName) {
                  case 'candidate_photo': item.image.imageUrl = this.candidateData.img_front || item.image.imageUrl; break;
                  case 'candidate_photo_left': item.image.imageUrl = this.candidateData.img_left || item.image.imageUrl; break;
                  case 'candidate_photo_right': item.image.imageUrl = this.candidateData.img_right || item.image.imageUrl; break;
                  case 'party_symbol': item.image.imageUrl = this.candidateData.political_party?.symbol_url || item.image.imageUrl; break;
                }
              }
            }
          }

          // In campaigner mode, pre-fill org fields text but keep them editable
          if (this.mode === 'campaigner' && controlName && campaignerEditableVars.includes(controlName)
              && this.candidateData && item.text) {
            switch (controlName) {
              case 'org_name': item.text.text = this.candidateData.organization?.name || item.text.text; break;
              case 'org_type': item.text.text = this.candidateData.organization?.type || item.text.text; break;
              case 'org_district': item.text.text = this.candidateData.organization?.district?.name || item.text.text; break;
              case 'org_taluka': item.text.text = this.candidateData.organization?.taluka?.name || item.text.text; break;
              case 'org_village': item.text.text = this.candidateData.organization?.village?.name || item.text.text; break;
              case 'org_city': item.text.text = this.candidateData.organization?.city?.name || item.text.text; break;
            }
          }
        }

        // 2) Asynchronous Phase: Image Conversion/Hydration
        try {
          const bg = await this.getImageDataUrl(post.backgroundurl);
          post.backgroundurl = bg;
        } catch (err) {
          console.error('Error fetching background image URL:', err);
          // It may still show as a plain image (a site that refuses fetch): only then go on.
          this.artFailed = !!post.backgroundurl && !(await this.imageLoads(post.backgroundurl));
          this.artGone = this.artFailed && [404, 410].includes((err as any)?.status);
        }

        for (const item of post.data) {
          if (item.image && item.image.imageUrl) {
            try {
              item.image.imageUrl = await this.getImageDataUrl(item.image.imageUrl);
            } catch (err) {
              console.error('Error fetching image URL:', err);
            }
          }
        }
        
        // 3) Trigger Initial Render
        await this.initialize();
        // Update post status with download counter
        if (this.postDetails.download_counter) {
          this.postStatus =
            'Total Download: ' + this.postDetails.download_counter;
        } else {
          this.postStatus = 'No download counter available';
        }
      } else if (post.deleted && post.msg) {
        this.postStatus = post.msg;
      }
      this.dataProccessed = true;
    } catch (error) {
      console.error('Error in getPostById:', error);
      this.postStatus = 'Error loading post';
    }
  }
  private imageLoads(url: string): Promise<boolean> {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = url;
    });
  }
  async getImageDataUrl(imageUrl: string): Promise<string> {
    if (!imageUrl) return '';
    
    // Prefix if it's a relative path (e.g. uploads/...)
    if (!imageUrl.startsWith('http') && !imageUrl.startsWith('data:') && !imageUrl.startsWith('assets/')) {
       // Clean up leading slashes to prevent double slashes (e.g. GraphApi + / + /uploads)
       const cleanedPath = imageUrl.startsWith('/') ? imageUrl.substring(1) : imageUrl;
       imageUrl = `${environment.GraphApi}/${cleanedPath}`;
    }

    try {
      const response = await fetch(imageUrl);
      if (!response.ok) throw Object.assign(new Error('Image answered ' + response.status), { status: response.status });
      const blob = await response.blob();

      // Convert the blob to a data URL
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch (error) {
      console.error('Error fetching or converting image:', error);
      throw error;
    }
  }
  async initialize(): Promise<void> {
    // The working copy and postDetailsDefault are one object, and typing changes it, so keep
    // the poster as it is before anything is typed: Start again goes back to this.
    if (this.postDetails) this.pristine = JSON.stringify(this.postDetails);
    try {
      await Promise.all([this.drawSVG(), this.buildForm()]);
    } catch (error) {
      console.error('An error occurred during initialization:', error);
    }
  }
  async drawSVG(opts: { live?: boolean } = {}) {
    // Keep each field's id across redraws: the form's controls are named after them.
    const previous = this.dataset;
    // The fields found while drawing. A live redraw (while the visitor types) keeps the
    // form's own list, so the inputs are never taken away and focus is not lost.
    const ds: any[] = [];
    if (!opts.live) this.dataset = ds;
    if (this.postDetails) {
      const backgroundurl = this.postDetails.backgroundurl;
      const svg = this.imageDraw.nativeElement;
      const svgDefs = document.createElementNS(
        'http://www.w3.org/2000/svg',
        'defs'
      ) as SVGDefsElement;
      while (svg.firstChild) {
        svg.removeChild(svg.firstChild);
      }
      const linkElement = document.createElementNS(
        'http://www.w3.org/2000/svg',
        'link'
      );
      linkElement.setAttribute('rel', 'stylesheet');
      linkElement.setAttribute(
        'href',
        'https://fonts.googleapis.com/css2?family=Anek+Gujarati:wght@100..800&family=Baloo+Bhai+2:wght@400..800&family=Farsan&family=Hind+Vadodara:wght@300;400;500;600;700&family=Kumar+One&family=Kumar+One+Outline&family=Mogra&family=Mukta+Vaani:wght@200;300;400;500;600;700;800&family=Noto+Sans+Gujarati:wght@100..900&family=Noto+Serif+Gujarati:wght@100..900&family=Rasa:ital,wght@0,300..700;1,300..700&family=Shrikhand&display=swap'
      );

      // Append the <link> element to the SVG's <defs> element
      svgDefs.appendChild(linkElement);
      svg.appendChild(svgDefs);
      this.renderer.setAttribute(
        svg,
        'viewBox',
        '0 0 ' + (this.postDetails.w || 0) + ' ' + (this.postDetails.h || 0)
      );
      const b = this.renderer.createElement(
        'image',
        'http://www.w3.org/2000/svg'
      );
      this.renderer.setAttribute(b, 'x', '0');
      this.renderer.setAttribute(b, 'y', '0');
      this.renderer.setAttribute(b, 'width', '100%'); // Set width to 100%
      this.renderer.setAttribute(b, 'height', '100%'); // Set height to 100%
      this.renderer.setAttribute(b, 'preserveAspectRatio', 'xMidYMid slice'); // Use slice to cover and maintain aspect ratio
      this.renderer.setAttribute(b, 'href', backgroundurl);
      this.renderer.appendChild(svg, svgDefs);
      this.renderer.appendChild(svg, b);
      let s = 0;
      this.boxedTexts = {};
      const textJobs: Promise<void>[] = [];
      this.postDetails?.data.forEach(async (item, i) => {
        const uniqueId = item.editable
          ? previous[s]?.id || Math.random().toString(36).substr(2, 9)
          : Math.random().toString(36).substr(2, 9);
        switch (true) {
          case !!item.text:
            if (item.text) {
              const t = this.renderer.createElement(
                'text',
                'http://www.w3.org/2000/svg'
              );
              let {
                x,
                y,
                dx,
                dy,
                fs,
                fw,
                text,
                type,
                controlName,
                api,
                lang,
                dependency,
                color,
                fontStyle,
                rotate,
                fontFamily,
                textShadow,
                backgroundColor,
                textEffects,
                textAnchor,
                alignmentBaseline,
                letterSpacing,
                lineHeight,
                textTransformation,
                originX,
                originY,
                opacity,
                wordSpacing,
                fontVariant,
                direction,
                writingMode,
                textLength,
                lengthAdjust,
                dominantBaseline,
                baselineShift,
                unicodeBidi,
                kerning,
                whiteSpace,
                fillOpacity,
                stroke,
                strokeWidth,
                strokeOpacity,
                fontSizeAdjust,
                fontStretch,
                visibility,
              } = item.text;

              if (text) {
                const lines = this.textFormat(text);
                !item.editable &&
                  this.renderer.setStyle(t, 'pointer-events', 'none');
                if (lines.length === 1) {
                  const textElement = this.renderer.createText(text);
                  if (controlName && lang && type && type == 'select') {
                    this.selectData[controlName] = {
                      lang: lang,
                      value: text,
                      api: api as string,
                      dependency: dependency || 'none',
                      text: textElement,
                    };
                  }
                  this.renderer.appendChild(t, textElement);
                } else {
                  // Calculate dy offset based on font size
                  const dyOffset = fs * (lineHeight || 1.5);

                  // Calculate dx offset based on text-anchor
                  let dxOffset = 0;
                  if (fontFamily) {
                    switch (textAnchor) {
                      case 'middle':
                        // For middle alignment, calculate the max width of the text and divide by 2
                        const maxWidthMiddle = lines.reduce((maxWidth, line) => {
                          const lineWidth = this.getTextWidth(line, fs, fontFamily);
                          return lineWidth > maxWidth ? lineWidth : maxWidth;
                        }, 0);
                        dxOffset = maxWidthMiddle / 2;
                        break;
                      case 'end':
                        // For end alignment, calculate the total width of the text
                        dxOffset = lines.reduce((maxWidth, line) => {
                          const lineWidth = this.getTextWidth(
                            line,
                            fs,
                            fontFamily
                          );
                          return lineWidth > maxWidth ? lineWidth : maxWidth;
                        }, 0);
                        break;
                      // For start alignment, dxOffset remains 0
                    }
                  }
                  // Iterate over each line of text
                  lines.forEach((line, index) => {
                    // Create a tspan element for each line
                    const tspanElement = this.renderer.createElement(
                      'tspan',
                      'http://www.w3.org/2000/svg'
                    );

                    // Set text content
                    this.renderer.appendChild(
                      tspanElement,
                      this.renderer.createText(line)
                    );

                    // Apply dy offset
                    if (index > 0 || (index === 0 && line.trim() === '')) {
                      this.renderer.setAttribute(
                        tspanElement,
                        'dy',
                        `${dyOffset}px`
                      );
                    }
                    this.renderer.setAttribute(tspanElement, 'x', x.toString());
                    // Apply dx offset based on text-anchor
                    switch (textAnchor) {
                      case 'middle':
                        // For middle alignment, set dx to half of the total width
                        this.renderer.setAttribute(
                          tspanElement,
                          'dx',
                          `-${dxOffset}px`
                        );
                        break;
                      case 'end':
                        // For end alignment, set dx to the total width
                        this.renderer.setAttribute(
                          tspanElement,
                          'dx',
                          `-${dxOffset}px`
                        );
                        break;
                      // For start alignment, dx remains 0
                    }

                    // Append tspan to text element
                    this.renderer.appendChild(t, tspanElement);
                  });
                }
              }

              let textAttributes: Record<string, string> = {
                'data-type': 'text',
                x: x.toString(),
                y: y.toString(),
                dx: dx ? dx.toString() : '0',
                dy: dy ? dy.toString() : '0',
                'font-size': fs.toString()+'px',
                fill: color || '#000000',
                'text-anchor': textAnchor || 'start',
                // 'alignment-baseline': alignmentBaseline || 'middle',
                'dominant-baseline': dominantBaseline || 'auto',
                'font-family': fontFamily ? fontFamily + ", sans-serif" : "Hind Vadodara, sans-serif",
                'font-weight': fw || '400',
                'text-decoration': fontStyle.underline ? 'underline' : 'none',
                'font-style': fontStyle.italic ? 'italic' : 'normal',
                opacity: opacity ? opacity.toString() : '1',
                'font-variant': fontVariant || 'normal',
                direction: direction || 'ltr',
                'writing-mode': writingMode || 'horizontal-tb',
                textLength: textLength ? textLength.toString() : '',
                lengthAdjust: lengthAdjust || 'spacing',
                'baseline-shift': baselineShift || '0',
                'unicode-bidi': unicodeBidi || 'normal',
                kerning: kerning ? kerning.toString() : '0',
                'white-space': whiteSpace || 'normal',
                'fill-opacity': fillOpacity ? fillOpacity.toString() : '1',
                stroke: stroke || 'none',
                'stroke-width': strokeWidth ? strokeWidth.toString() : '0',
                'stroke-opacity': strokeOpacity ? strokeOpacity.toString() : '1',
                'font-size-adjust': fontSizeAdjust ? fontSizeAdjust.toString() : '',
                'font-stretch': fontStretch || 'normal',
                visibility: visibility || 'visible',
                'paint-order': 'stroke fill',
                'stroke-linejoin': 'round',
              };
              if (backgroundColor) {
                textAttributes['background-color'] = backgroundColor;
              }
              if (textEffects) {
              }
              // Apply other text styles
              // Note: 'white-space' is NOT a valid SVG presentation attribute.
              // Setting it on a <text> element causes iOS Safari/WebKit to drop
              // the style block silently, preventing text from rendering.
              let textStyles: Record<string, string> = {
                '-webkit-user-select': 'none',
                'letter-spacing': letterSpacing ? `${letterSpacing}px` : '0',
                'word-spacing': wordSpacing ? `${wordSpacing}px` : '0',
                'line-height': lineHeight ? `${lineHeight}` : '1.5',
                'text-transform': textTransformation || 'none',
              };
              if (textShadow.enable) {
                textAttributes['filter'] =
                  `drop-shadow(${textShadow.offsetX}px ${textShadow.offsetY}px ${textShadow.blur}px ${textShadow.color})` ||
                  'none';
              }
              textAttributes = sanitizeSvgTextAttributes(textAttributes);
              Object.entries(textAttributes).forEach(([key, value]) => {
                // 1) Skip null / undefined / empty-string values
                if (value === null || value === undefined || value === '')
                  return;

                // 2) Fix opacity → SVG requires 0..1
                if (key === 'opacity') {
                  const num = parseFloat(String(value));
                  if (!Number.isFinite(num) || num < 0 || num > 1) {
                    value = '1';
                  } else {
                    value = String(num);
                  }
                }

                // 3) Fix invalid textLength → must be a number; skip if empty/invalid
                if (key === 'textLength') {
                  const num = Number(value);
                  if (Number.isNaN(num)) return; // <-- prevents Safari error: Unexpected end of attribute
                  value = String(num);
                }

                // 4) Apply
                try {
                  this.renderer.setAttribute(t, key, String(value));
                } catch (err) {
                  console.warn(
                    `Skipping invalid SVG attribute: ${key}=${value}`,
                    err
                  );
                }
              });

              Object.entries(textStyles).forEach(([key, value]) =>
                this.renderer.setStyle(t, key, value)
              );

              this.renderer.setAttribute(t, 'data-id', uniqueId);
              this.renderer.appendChild(svg, t);
              if (rotate || (originX !== undefined && originY !== undefined)) {
                let cx = x;
                let cy = y;
                const originPref = Number(originX || 0);
                if (text && originPref !== 1) { // 1 = Anchor (X, Y)
                  const lines = this.textFormat(text);
                  const maxW = lines.reduce((max, line) => {
                    const w = this.getTextWidth(line, fs, fontFamily);
                    return w > max ? w : max;
                  }, 0);
                  
                  if (originPref === 2) {
                     cx = (textAnchor === 'middle') ? x - maxW/2 : (textAnchor === 'end' ? x - maxW : x);
                  } else if (originPref === 3) {
                     cx = (textAnchor === 'middle') ? x + maxW/2 : (textAnchor === 'end' ? x : x + maxW);
                  } else { // Center
                     if (textAnchor === 'middle') cx = x;
                     else if (textAnchor === 'end') cx = x - maxW / 2;
                     else cx = x + maxW / 2;
                  }
                  cy = y - (fs * 0.35); // Visual center
                }
                const transformValue = `rotate(${rotate || 0} ${cx} ${cy})`;
                this.renderer.setAttribute(t, 'transform', transformValue);
              }
              // Boxed text and effects are drawn by the same code as the editor.
              if (usesTextLayout(item.text) || usesTextDecor(item.text)) {
                textJobs.push(this.drawTextExtras(svg as SVGSVGElement, t, item.text, text || ''));
              }
              if (ds[s] == undefined && item.editable) {
                ds.push({
                  id: uniqueId,
                  lang: lang || 'en',
                  value: text || 'Select ' + item.title + '',
                  index: i.toString(),
                  type: type,
                  title: item.title,
                  controlName: controlName,
                  api: api,
                  dependency: dependency,
                });
              }
               if (item.editable) {
                this.renderer.listen(t, 'click', () => {
                  this.selectedIndex = i;
                  this.selectedID = uniqueId;
                  // this.setText();
                });
              }
              // const fontLink = this.getFontPath(fontFamily, fw) || 'Hind_Vadodara/HindVadodara-Regular';
              // await this.loadFont(`assets/fonts/${fontLink}.ttf`)
              if (item.editable) {
                s++;
              }
            }
            break;
          case !!item.rect:
            if (item.rect) {
              const rect = this.Rect.createRect(item.rect);
              this.renderer.appendChild(svg, rect);
              return rect;
            }
            break;
          case !!item.circle:
            if (item.circle) {
              const c = this.Circle.createCircle(item.circle);
              this.renderer.appendChild(svg, c);
              return c;
            }
            break;
          case !!item.ellipse:
            if (item.ellipse) {
              const e = this.Ellipse.createEllipse(item.ellipse);
              this.renderer.appendChild(svg, e);
              return e;
            }
            break;
          case !!item.image:
            if (item.image) {
              const {
                x,
                y,
                r,
                imageUrl,
                borderColor,
                borderWidth,
                shape,
                origin,
                placeholder,
                svgProperties,
                rotate,
                controlName,
              } = item.image;

              const { w, h } = this.commonService.calculateWH(item.image);
              let element: any;
              switch (shape) {
                case 'circle':
                  element = this.renderer.createElement(
                    'circle',
                    'http://www.w3.org/2000/svg'
                  );
                  this.renderer.setAttribute(element, 'cx', String(x));
                  this.renderer.setAttribute(element, 'cy', String(y));
                  this.renderer.setAttribute(element, 'r', String(r));
                  this.renderer.setAttribute(element, 'data-type', 'circle');
                  break;
                case 'ellipse':
                  element = this.renderer.createElement(
                    'ellipse',
                    'http://www.w3.org/2000/svg'
                  );
                  this.renderer.setAttribute(element, 'cx', String(x));
                  this.renderer.setAttribute(element, 'cy', String(y));
                  this.renderer.setAttribute(element, 'rx', String(r));
                  this.renderer.setAttribute(element, 'ry', String(r));
                  this.renderer.setAttribute(element, 'data-type', 'ellipse');
                  break;
                case 'rect':
                case 'rect_3_2':
                case 'rect_4_3':
                case 'rect_16_9':
                case 'rect_1_1':
                case 'rect_5_4':
                case 'rect_3_1':
                case 'rect_7_5':
                case 'rect_2_3':
                case 'rect_3_4':
                case 'rect_9_16':
                case 'rect_4_5':
                case 'rect_5_7':
                  element = this.renderer.createElement(
                    'rect',
                    'http://www.w3.org/2000/svg'
                  );
                  this.renderer.setAttribute(element, 'x', String(x)); // X coordinate
                  this.renderer.setAttribute(element, 'y', String(y)); // Y coordinate
                  this.renderer.setAttribute(element, 'width', String(w)); // Width
                  this.renderer.setAttribute(element, 'height', String(h)); // Height
                  this.renderer.setAttribute(element, 'data-type', 'rect');
                  this.renderer.setAttribute(element, 'fill', '#FFF');
                  break;
                default:
                  console.error('Invalid shape');
                  return null;
              }
              if (element !== null) {
                // Set common attributes for all shapes
                const id = uniqueId;
                this.renderer.setAttribute(element, 'fill', 'url(#' + id + ')');
                !item.editable &&
                  this.renderer.setStyle(element, 'pointer-events', 'none');
                this.renderer.setStyle(element, 'filter', 'url(#shadow)');
                const imagePattern = this.renderer.createElement(
                  'pattern',
                  'http://www.w3.org/2000/svg'
                );
                this.renderer.setAttribute(imagePattern, 'id', id);
                this.renderer.setAttribute(imagePattern, 'x', '0');
                this.renderer.setAttribute(imagePattern, 'y', '0');
                this.renderer.setAttribute(imagePattern, 'height', '100%');
                this.renderer.setAttribute(imagePattern, 'width', '100%');
                this.renderer.setAttribute(
                  imagePattern,
                  'viewBox',
                  '0 0 ' + String(w) + ' ' + String(h)
                );
                this.renderer.setAttribute(element, 'data-id', uniqueId);
                if (ds[s] == undefined && item.editable) {
                  ds.push({
                    id: uniqueId,
                    value: imageUrl || '',
                    index: i.toString(),
                    type: 'image',
                    title: item.title,
                    controlName: controlName,
                  });
                }
                if (item.editable) {
                  this.renderer.listen(element, 'click', () => {
                    this.selectedIndex = i;
                    this.selectedID = uniqueId;
                    // this.setImage();
                  });
                }
                const image = this.renderer.createElement(
                  'image',
                  'http://www.w3.org/2000/svg'
                );
                this.renderer.setAttribute(image, 'x', '0');
                this.renderer.setAttribute(image, 'y', '0');
                this.renderer.setAttribute(image, 'width', String(w));
                this.renderer.setAttribute(image, 'height', String(h));
                this.renderer.setAttribute(image, 'href', imageUrl);

                const extraRect = this.renderer.createElement(
                  'rect',
                  'http://www.w3.org/2000/svg'
                );
                this.renderer.setAttribute(extraRect, 'x', '0'); // X coordinate
                this.renderer.setAttribute(extraRect, 'y', '0'); // Y coordinate
                this.renderer.setAttribute(extraRect, 'width', String(w)); // Width
                this.renderer.setAttribute(extraRect, 'height', String(h)); // Height
                this.renderer.setAttribute(extraRect, 'fill', '#FFFFFF');

                item.editable &&
                  this.renderer.appendChild(imagePattern, extraRect);

                this.renderer.appendChild(imagePattern, image);
                this.renderer.appendChild(svg, imagePattern);

                // Apply border if needed
                if (borderWidth && borderColor) {
                  this.renderer.setAttribute(element, 'stroke', borderColor);
                  this.renderer.setAttribute(
                    element,
                    'stroke-width',
                    String(borderWidth)
                  );
                }

                // Apply SVG properties if provided
                // if (svgProperties) {
                //   Object.keys(svgProperties).forEach(key => {
                //     const propertyKey = key as keyof SvgProperties;
                //     const attributeValue = svgProperties[propertyKey];
                //     this.renderer.setAttribute(element!, propertyKey, String(attributeValue));
                //   });
                // }
                this.renderer.appendChild(svg, element);
                if (rotate || (x !== undefined && y !== undefined)) {
                  // Same centre as the editor (x + width/2, y + height/2), but from the
                  // design's own size: getBBox() reads 0 while the poster is still
                  // hidden, which turned rotated images around their corner.
                  const transformValue = `rotate(${rotate || 0} ${
                    x + w / 2
                  } ${y + h / 2})`;
                  this.renderer.setAttribute(
                    element,
                    'transform',
                    transformValue
                  );
                }
                if (item.editable) {
                  s++;
                }
                return element as any;
              }
            }
            break;
          default:
            break;
        }
      });
      // Wait for boxed text, so a download never catches it half drawn.
      await Promise.all(textJobs.map((j) => j.catch((e) => console.error('Text drawing failed:', e))));
    }
    if (opts.live) {
      // Dropdown layers can hold an id: show the name, from the lists already loaded.
      await this.showSelectNames();
      return;
    }
    this.downloaded = false;
    this.canDownload = false;
    this.formData.reset({}, { emitEvent: false });

    for (const key in this.selectData) {
      const data = this.selectData[key];
      if (data.dependency === 'none') {
        await this.loadData(key, data.api);
      } else {
        await this.setupDependency(key, data);
      }
    }
    await this.showSelectNames();
  }

  private selectNames = new Map<string, string>();
  /** Dropdown layers can hold an id or a name: draw the name, from the lists loaded so far. */
  private async showSelectNames(): Promise<void> {
    for (const key in this.selectData) {
      const data = this.selectData[key];
      if (!data.value) continue;
      const matched = (this.apiData[key] || []).find(
        (item) => placeName(item, data.lang) === data.value || String(item.id) === String(data.value)
      );
      // A sample id can drop out of a list (a village, once another taluka is picked):
      // keep showing the name it had.
      const cacheKey = key + '|' + data.value;
      if (matched) this.selectNames.set(cacheKey, placeName(matched, data.lang));
      const name = matched ? placeName(matched, data.lang) : this.selectNames.get(cacheKey) ?? data.value;
      this.renderer.setValue(data.text, name);
      const boxed = this.boxedTexts[key];
      if (boxed) await this.relayoutText(boxed, name);
    }
  }

  /** Boxed text layers by list name, so a picked option can be fitted into the box again. */
  private boxedTexts: { [controlName: string]: { svg: SVGSVGElement; t: SVGTextElement; s: any; bg: SVGRectElement | null } } = {};

  /** Draw a text layer's box layout and effects, keeping its place among the layers. */
  private async drawTextExtras(svg: SVGSVGElement, t: SVGTextElement, s: any, display: string): Promise<void> {
    if (usesTextLayout(s)) {
      await layoutTextInto(svg, t, s, display);
      applyTextRotation(t, s);
    }
    const bg = applyTextDecor(t, s);
    if (usesTextLayout(s) && s.type === 'select' && s.controlName) {
      this.boxedTexts[s.controlName] = { svg, t, s, bg };
    }
  }

  private async relayoutText(entry: { svg: SVGSVGElement; t: SVGTextElement; s: any; bg: SVGRectElement | null }, display: string): Promise<void> {
    if (!entry.t.isConnected) return;
    await layoutTextInto(entry.svg, entry.t, entry.s, display || '');
    applyTextRotation(entry.t, entry.s);
    if (entry.bg) syncTextBackground(entry.bg, entry.t, entry.s);
  }
  async buildForm() {
    // A new group in one step: removing and adding controls one by one left the
    // template pointing at controls that were gone (the _rawValidators errors),
    // and every rebuild left the old subscriptions running.
    this.formSubs.unsubscribe();
    this.formSubs = new Subscription();
    const g = this.fb.group({});
    const selectData: {
      [key: string]: {
        title: string;
        control: FormControl;
        api: string;
        dependency: string;
      };
    } = {};
    this.dataset.forEach((field) => {
      const index = parseInt(field.index, 10);
      if (!isNaN(index) && this.postDetails?.data) {
        if (field.type === 'text' || field.type === 'date') {
          const textData = this.postDetails.data.filter(
            (_, i) => i === index
          )[0]?.text;
          if (textData) {
            g.addControl(
              field.id,
              this.fb.control('', Validators.required)
            );
            const sample = textData.text;
            this.watch(g.get(field.id), (v) => {
              // An emptied field shows the poster's own sample text again.
              textData.text = v || sample;
              field.value = v;
              this.livePreview();
            });
          }
        } else if (field.type === 'select') {
          const textData = this.postDetails.data.filter(
            (_, i) => i === index
          )[0]?.text;
          if (textData) {
            g.addControl(
              field.id,
              this.fb.control(field.value, Validators.required)
            );
            this.watch(g.get(field.id), (v) => {
              let displayText = v;
              if (field.controlName && this.apiData[field.controlName]) {
                const matched = this.apiData[field.controlName].find((item: any) => String(item.id) === String(v));
                if (matched) {
                  displayText = placeName(matched, field.lang);
                }
              }
              if (displayText) textData.text = displayText;
              field.value = v;
              this.livePreview();
            });
            if (field.dependency && field.controlName && field.api) {
              selectData[field.controlName] = {
                title: field.title,
                control: g.get(field.id) as FormControl,
                api: field.api,
                dependency: field.dependency,
              };
            }
          }
        } else if (field.type === 'image') {
          const textData = this.postDetails.data.filter(
            (_, i) => i === index
          )[0]?.image;
          if (textData) {
            g.addControl(
              field.id,
              this.fb.control('')
            );
            g.addControl(
              field.id + '-file',
              this.fb.control('', Validators.required)
            );
            this.watch(g.get(field.id), (v) => {
              if (v) {
                textData.imageUrl = v;
                field.value = v;
                this.livePreview();
              }
            });
          }
        }
      }
    });
    for (const key in selectData) {
      const s = selectData[key];
      // Ensure the dependency exists and has a control
      if (
        selectData[key].dependency !== 'none' &&
        selectData[key].dependency in selectData && // Check if dependency exists in selectData
        selectData[selectData[key].dependency].control // Ensure control exists
      ) {
        this.watch(selectData[selectData[key].dependency].control, 
          async (value) => {
            if (value) {
              const dependentApi = `${s.api}${value}`;
              await this.fetchDataFromAPI(dependentApi, key);
            }
          }
        );
      }
    }
    if (this.postDetails && this.postDetails.track) {
      // Add a mobile control to the form. You can add additional validators if needed.
      g.addControl(
        'mobile',
        new FormControl('', [
          Validators.required,
          Validators.pattern(/^\+?[0-9]{10,15}$/),
        ])
      );
      // The visitor must agree before their details are saved (see the notice on the form).
      g.addControl('consent', new FormControl(false, [Validators.requiredTrue]));
    }
    this.formData = g;
  }

  /**
   * How many details are still needed: shown on the main button until there are none.
   * Read on each render (a handful of controls): place lists are switched on later
   * without events, so a count kept from events would go stale.
   */
  get missing(): number {
    const left = new Set<string>();
    for (const [name, c] of Object.entries(this.formData.controls)) {
      // A photo has two controls (the picture and its file): count it once.
      if (c.invalid) left.add(name.replace(/-file$/, ''));
    }
    return left.size;
  }

  /** The poster follows the form: redraw shortly after the visitor stops typing. */
  private liveTimer: ReturnType<typeof setTimeout> | null = null;
  private drawing: Promise<void> | null = null;
  private redrawAgain = false;
  livePreview(): void {
    if (!this.isBrowser || this.canDownload) return;
    if (this.liveTimer) clearTimeout(this.liveTimer);
    this.liveTimer = setTimeout(() => this.redrawLive(), 300);
  }
  private async redrawLive(): Promise<void> {
    this.liveTimer = null;
    if (this.drawing) { this.redrawAgain = true; return; }
    this.drawing = this.drawSVG({ live: true }).catch((e) => console.error('Live preview failed:', e));
    await this.drawing;
    this.drawing = null;
    this.showSpot(); // the text changed size: follow it
    this.placeSpots();
    if (this.redrawAgain) { this.redrawAgain = false; this.redrawLive(); }
  }
  private stopLivePreview(): void {
    if (this.liveTimer) clearTimeout(this.liveTimer);
    this.liveTimer = null;
    this.redrawAgain = false;
  }

  /** Follow a control's changes until the form is rebuilt or the page is left. */
  private watch(control: AbstractControl | null, fn: (v: any) => void): void {
    if (control) this.formSubs.add(control.valueChanges.subscribe(fn));
  }
  textFormat(text: string): string[] {
    const formattedText = text
      .replace(/\n/g, '\n')
      .replace(/\n(?!\*{3})/g, '***\n');
    const lines = formattedText.split('\n');
    for (let i = 0; i < lines.length; i++) {
      lines[i] = lines[i].replace(/\*\*\*/g, '\u00A0');
    }
    return lines;
  }
  getTextWidth(text: string, fontSize: number, fontFamily: string): number {
    const svgText = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'text'
    );
    svgText.setAttribute('font-size', `${fontSize}px`);
    svgText.setAttribute('font-family', fontFamily);
    svgText.textContent = text;
    document.body.appendChild(svgText);
    const width = svgText.getBBox().width;
    document.body.removeChild(svgText);
    return width;
  }
  private async loadData(key: string, api: string) {
    if (!this.apiData[key]) {
      await this.fetchDataFromAPI(api, key);
    }
  }
  private async setupDependency(
    key: string,
    data: { lang: string; value: string; api: string; dependency: string }
  ) {
    if (!data.api.endsWith('/')) {
      data.api += '/';
    }
    const dependencyKey = data.dependency;
    const dependencyControl = this.selectData[dependencyKey].value;
    const dependentApi = `${data.api}${dependencyControl}`;
    await this.fetchDataFromAPI(dependentApi, key);
  }
  readonly placeName = placeName;

  /** Whose districts to offer: the poster's state, or the visitor's for a poster for all states. */
  private get placesState(): string {
    const code = this.postDetailsDefault?.state_code;
    return code || (code === null ? this.i18n.state() : HOME_STATE);
  }

  /** The visitor chose another state while a poster for all states is open. */
  private async newPlaces(): Promise<void> {
    if (this.postDetailsDefault?.state_code !== null) return;
    const lists = this.dataset.filter((field) => field.type === 'select' && field.api);
    if (!lists.some((field) => isDistrictList(field.api))) return;
    for (const field of lists) {
      if (isDistrictList(field.api)) await this.fetchDataFromAPI(field.api!, field.controlName!);
      else if (field.dependency && field.dependency !== 'none') this.apiData[field.controlName!] = [];
      else continue;
      this.formData.get(field.id)?.reset('');
    }
  }
  async fetchDataFromAPI(apiUrl: string, controlName: string): Promise<void> {
    try {
      const data = await this.http.get<any[]>(currentApiUrl(placesUrl(apiUrl, this.placesState))).toPromise();
      if (controlName && data) {
        this.apiData[controlName] = data;
      } else {
        this.apiData[controlName] = [];
      }
    } catch (error) {
      console.error('Error fetching data from API:', error);
    }
  }
  async onSubmitFormData() {
    this.commonService.markFormGroupTouched(this.formData);
    this.submitted = true;
    if (!this.formData.valid) {
      this.focusFirstInvalid();
      return;
    }
    if (this.formData.valid) {
      this.stopLivePreview();
      if (this.drawing) await this.drawing;
      this.lastValues = this.formData.getRawValue();
      this.dataset.forEach((field) => {
        const index = parseInt(field.index, 10);
        // iOS fix: always read from the reactive form control directly,
        // because valueChanges may not fire on every keystroke on iOS virtual keyboard
        const controlValue = this.formData.get(field.id)?.value ?? field.value;
        if (!isNaN(index) && this.postDetails?.data) {
          if (field.type === 'text' || field.type === 'date') {
            const textData = this.postDetails.data.filter(
              (_, i) => i === index
            )[0]?.text;
            if (textData) {
              textData.text = controlValue;
              field.value = controlValue;
              this.canDownload = false;
            }
          } else if (field.type === 'image') {
            const imageData = this.postDetails.data.filter(
              (_, i) => i === index
            )[0]?.image;
            if (imageData) {
              // Only override imageUrl if the user actually selected a new image.
              // If the form control is empty, keep the existing imageUrl from the template.
              if (controlValue) {
                imageData.imageUrl = controlValue;
                field.value = controlValue;
              }
              this.canDownload = false;
            }
          }
        }
      });
      const formDataValues = { ...this.formData.value };

      this.dataset.forEach((field) => {
        delete formDataValues[field.id];
        delete formDataValues[field.id + '-file'];

        if (
          !(field.type === 'image' || (field.id && field.id.endsWith('-file')))
        ) {
          let valueToStore = field.value;
          if (field.type === 'select' && field.controlName && this.apiData[field.controlName]) {
             const matched = this.apiData[field.controlName].find((item: any) => String(item.id) === String(field.value));
             if (matched) {
                valueToStore = placeName(matched, field.lang);
             }
          }
          formDataValues[field.title] = valueToStore;
        }
      });
      // Record the submission for tracking. The poster must still be made if
      // this fails, so it runs alongside drawing and its errors are only logged.
      // Only for posters with tracking switched on (the server checks this too).
      const consent = formDataValues['consent'] === true;
      delete formDataValues['consent'];
      if (this.imgParam && this.postDetails?.track && consent) {
        this.trackService.saveData(formDataValues, this.imgParam, consent).subscribe({
          error: (err) => console.warn('Tracking was not saved:', err?.message || err),
        });
      }

      await this.drawSVG();
      this.canDownload = true;
      this.posterExport.prepare(this.imageDraw?.nativeElement);
      this.activeField = this.previewField = null;
      this.endIntro();
      this.drawOutlines([]);
      if (this.imgParam) this.PS.countStep(this.imgParam, 'made');
      this.submitted = false;
      this.formData.reset({}, { emitEvent: false });
      this.scrollToActions();
    }
  }

  /** Back to the form with everything that was typed and chosen still there. */
  editDetails(): void {
    this.canDownload = false;
    this.downloaded = false;
    if (this.lastValues) this.formData.patchValue(this.lastValues);
    setTimeout(() => this.scrollToForm(), 0);
    this.onPosterShown();
  }

  /** Clears the form and the poster, after asking. */
  async startAgain(): Promise<void> {
    const ok = await this.confirmDialog.ask({
      title: this.i18n.t('Start again?'),
      message: this.i18n.t('All the details you typed and the photos you added will be removed.'),
      confirmText: this.i18n.t('Remove everything'),
      cancelText: this.i18n.t('Keep it'),
      danger: true,
    });
    if (!ok) return;
    await this.resetForm();
    setTimeout(() => this.scrollToForm(), 0);
  }

  /** On phones the form is below the poster: take the visitor there. */
  scrollToForm(): void {
    if (!this.isBrowser) return;
    const card = document.getElementById('poster-form-card');
    card?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const first = card?.querySelector<HTMLElement>('input:not([type=hidden]):not([type=file]), select, .pp-photo-btn');
    first?.focus({ preventScroll: true });
  }

  private scrollToActions(): void {
    if (!this.isBrowser) return;
    setTimeout(() => {
      const ready = document.getElementById('poster-ready');
      ready?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      ready?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
    }, 0);
  }

  private focusFirstInvalid(): void {
    if (!this.isBrowser) return;
    setTimeout(() => {
      const el = document.querySelector<HTMLElement>('#poster-form-card [aria-invalid="true"]');
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus({ preventScroll: true });
    }, 0);
  }

  /** On phones, a small copy of the poster stays at the top while the form is in use. */
  typing = false;
  onFormFocusIn(ev: FocusEvent): void {
    const wasTyping = this.typing;
    this.posterExport.prepare(this.imageDraw?.nativeElement);
    this.typing = true;
    const owner = (ev.target as HTMLElement).closest('[data-field]') as HTMLElement | null;
    this.activeField = owner?.dataset['field'] || null;
    this.previewField = null;
    this.endIntro();
    // Wait a frame: on phones the poster shrinks first (the outline is drawn in its coordinates anyway).
    requestAnimationFrame(() => this.showSpot());
    if (!this.isBrowser || !window.matchMedia('(max-width: 991.98px)').matches) return;
    // The small poster covers the top third: bring the field in use to the middle.
    const field = (ev.target as HTMLElement).closest('.pp-field') as HTMLElement | null;
    setTimeout(() => field?.scrollIntoView({ block: 'center', behavior: wasTyping ? 'smooth' : 'auto' }), wasTyping ? 0 : 280);
  }
  onFormFocusOut(ev: FocusEvent): void {
    const form = ev.currentTarget as HTMLElement;
    const next = ev.relatedTarget as Node | null;
    if (!next || !form.contains(next)) {
      this.typing = false;
      this.activeField = null;
      this.showSpot();
    }
  }

  /** The field in use: its spot on the poster is outlined. */
  private activeField: string | null = null;
  @ViewChild('spotLayer') private spotLayer?: ElementRef<SVGSVGElement>;

  /** The spot under the pointer or keyboard focus on the poster itself. */
  private previewField: string | null = null;

  /**
   * Outline the poster layer of the field in use, in a layer over the poster (never inside
   * it, so the downloaded image is unchanged).
   */
  showSpot(): void {
    if (this.introOn) return;
    const id = this.previewField || this.activeField;
    this.drawOutlines(id ? [id] : []);
  }

  private drawOutlines(ids: string[]): void {
    const layer = this.spotLayer?.nativeElement;
    if (!this.isBrowser || !layer) return;
    while (layer.firstChild) layer.removeChild(layer.firstChild);
    if (this.canDownload) return;
    for (const id of ids) {
      const found = this.findLayer(id);
      if (!found) continue;
      const { el, m, box } = found;
      let shape: SVGElement;
      if (el.tagName === 'text') {
        shape = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        shape.setAttribute('x', String(box.x));
        shape.setAttribute('y', String(box.y));
        shape.setAttribute('width', String(box.width));
        shape.setAttribute('height', String(box.height));
        shape.setAttribute('rx', String(box.pad));
      } else {
        // A photo frame: the same shape, outlined.
        shape = el.cloneNode(false) as SVGElement;
        for (const name of ['id', 'data-id', 'style', 'filter', 'fill', 'class', 'transform', 'clip-path', 'mask']) shape.removeAttribute(name);
      }
      shape.setAttribute('transform', `matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e} ${m.f})`);
      // Two strokes, so the outline shows on light and dark posters alike.
      const halo = shape.cloneNode(false) as SVGElement;
      halo.setAttribute('class', 'pp-spot-halo');
      shape.setAttribute('class', 'pp-spot-line');
      layer.appendChild(halo);
      layer.appendChild(shape);
    }
  }

  /** A field's layer on the poster: its box (text gets a margin) and its transform in poster units. */
  private findLayer(id: string) {
    const svg = this.imageDraw?.nativeElement as SVGSVGElement | undefined;
    if (!svg || this.showThumbnail) return null;
    const el = svg.querySelector(`[data-id="${CSS.escape(id)}"]`) as SVGGraphicsElement | null;
    const toScreen = el?.getScreenCTM?.();
    const svgCtm = svg.getScreenCTM();
    if (!el || !toScreen || !svgCtm) return null;
    const b = el.getBBox();
    if (!b.width && !b.height) return null;
    const pad = el.tagName === 'text' ? Math.max(b.height * 0.18, 4) : 0;
    const box = { x: b.x - pad, y: b.y - pad, width: b.width + pad * 2, height: b.height + pad * 2, pad };
    return { el, m: svgCtm.inverse().multiply(toScreen), box };
  }

  /** Tap areas over the poster, in percent of its size. */
  spots: { id: string; title: string; x: number; y: number; w: number; h: number; round: boolean }[] = [];
  private placeSpots(): void {
    const W = this.postDetails?.w || 0;
    const H = this.postDetails?.h || 0;
    if (!this.isBrowser || !W || !H) return;
    const spots: typeof this.spots = [];
    for (const field of this.dataset) {
      const found = this.findLayer(field.id);
      if (!found) continue;
      const { el, m, box } = found;
      const corners = [[box.x, box.y], [box.x + box.width, box.y], [box.x, box.y + box.height], [box.x + box.width, box.y + box.height]];
      const xs = corners.map(([x, y]) => ((m.a * x + m.c * y + m.e) / W) * 100);
      const ys = corners.map(([x, y]) => ((m.b * x + m.d * y + m.f) / H) * 100);
      const clamp = (v: number) => Math.min(100, Math.max(0, v));
      const x = clamp(Math.min(...xs)), y = clamp(Math.min(...ys));
      const w = clamp(Math.max(...xs)) - x, h = clamp(Math.max(...ys)) - y;
      if (w <= 0 || h <= 0) continue;
      spots.push({ id: field.id, title: field.title, x, y, w, h, round: el.tagName === 'circle' || el.tagName === 'ellipse' });
    }
    this.spots = spots;
  }

  /** On opening: outline everything that can be changed, once, until it fades or a field is used. */
  introOn = false;
  private introDone = false;
  private introTimer: ReturnType<typeof setTimeout> | null = null;
  private onPosterShown(): void {
    if (!this.isBrowser) return;
    // Wait for the poster to replace the preview image: layers can't be measured while hidden.
    setTimeout(() => {
      this.placeSpots();
      // Text changes size when its font arrives.
      document.fonts?.ready.then(() => this.placeSpots());
      if (this.introDone || this.activeField || !this.spots.length) return;
      this.introDone = true;
      this.introOn = true;
      this.drawOutlines(this.spots.map((s) => s.id));
      this.introTimer = setTimeout(() => this.endIntro(), 2200);
    });
  }
  private endIntro(): void {
    if (this.introTimer) clearTimeout(this.introTimer);
    this.introTimer = null;
    if (!this.introOn) return;
    this.introOn = false;
    this.showSpot();
  }

  previewSpot(id: string | null): void {
    this.previewField = id;
    if (id) this.endIntro();
    this.showSpot();
  }

  /** Pressing the poster must not take focus from the field in use: the small poster would jump. */
  onPosterPress(ev: MouseEvent): void {
    if (!this.canDownload) ev.preventDefault();
  }

  /** Open the field of the tapped spot. Small spots can be missed by a finger's width. */
  onPosterTap(ev: MouseEvent): void {
    if (this.canDownload || this.showThumbnail) return;
    const button = (ev.target as HTMLElement).closest?.('[data-spot]') as HTMLElement | null;
    // Keyboard and assistive tools press the button itself, with no pointer position.
    if (ev.detail === 0) {
      if (button) this.openField(button.dataset['spot']!);
      return;
    }
    this.placeSpots();
    const frame = (ev.currentTarget as HTMLElement).getBoundingClientRect();
    const px = ev.clientX - frame.left;
    const py = ev.clientY - frame.top;
    const near = this.spots
      .map((s) => {
        const x = (s.x / 100) * frame.width, y = (s.y / 100) * frame.height;
        const w = (s.w / 100) * frame.width, h = (s.h / 100) * frame.height;
        const gap = Math.hypot(Math.max(x - px, 0, px - x - w), Math.max(y - py, 0, py - y - h));
        return { id: s.id, gap, area: w * h };
      })
      .filter((s) => s.gap <= 16)
      // The closest; where spots overlap, the smaller one (a name over a photo).
      .sort((a, b) => a.gap - b.gap || a.area - b.area)[0];
    if (near) this.openField(near.id);
  }

  private openField(id: string): void {
    const field = document.querySelector(`#poster-form-card [data-field="${CSS.escape(id)}"]`);
    const control = field?.querySelector<HTMLElement>('input.pp-input, select, button.pp-slot');
    if (!control) return;
    // Focus within the tap itself, or iPhones don't open the keyboard.
    control.focus({ preventScroll: true });
    if (control instanceof HTMLSelectElement) {
      try { (control as any).showPicker?.(); } catch { /* the list opens on the next tap */ }
    } else if (control instanceof HTMLButtonElement) {
      this.openPhotoPicker(id);
    }
  }

  /** Enter (the keyboard's "next") moves to the next field; in the last one it makes the poster. */
  onEnter(ev: Event): void {
    const input = ev.target as HTMLElement;
    // Enter that accepts a word in a Gujarati keyboard is not a "next".
    if ((ev as KeyboardEvent).isComposing || !input.matches('input.pp-input')) return;
    const all = Array.from((ev.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('.pp-input, .pp-slot'));
    const next = all[all.indexOf(input) + 1];
    if (!next) return;
    ev.preventDefault();
    next.focus({ preventScroll: true });
    if (!window.matchMedia('(max-width: 991.98px)').matches) next.scrollIntoView({ block: 'nearest' });
  }

  private photoElement(index: string) {
    return this.postDetails?.data[parseInt(index, 10)]?.image as ImageElement | undefined;
  }

  /** Round photo frames (circle, ellipse) get a round picker. */
  isRoundPhoto(index: string): boolean {
    const shape = this.photoElement(index)?.shape || '';
    return shape === 'circle' || shape === 'ellipse';
  }

  /** The picker has the same shape as the photo's frame on the poster (width / height). */
  photoRatio(index: string): string {
    const image = this.photoElement(index);
    if (!image) return '1';
    const { w, h } = this.commonService.calculateWH(image);
    return w && h ? `${w} / ${h}` : '1';
  }

  /** Send the poster image itself (not a link) through the phone's share sheet. */
  async sendOnWhatsApp(): Promise<void> {
    this.loaderService.show(0);
    let png: string;
    try {
      png = await this.posterExport.toPng(this.imageDraw.nativeElement);
    } catch (error) {
      this.loaderService.hide();
      console.error('Could not make the poster image', error);
      this.toastService.show(this.i18n.t('The poster could not be made. Try again.'), { class: 'bg-danger text-light' });
      return;
    }
    this.loaderService.hide();
    const blob = await (await fetch(png)).blob();
    const file = new File([blob], `PostNew-${this.postDetails?.id || 'poster'}.png`, { type: 'image/png' });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (!nav.share || !nav.canShare?.({ files: [file] })) {
      // No share sheet with files here (most computers): save it instead.
      await this.capturePhoto();
      return;
    }
    try {
      await nav.share({ files: [file], text: `${this.postDetails?.title?.trim() || ''}\n${this.baseUrl}poster/${this.postDetails?.id}` });
    } catch (e: any) {
      if (e?.name !== 'AbortError') {
        console.error('Share failed', e);
        await this.capturePhoto();
      }
      return; // closing the share sheet is not a download
    }
    this.downloaded = true;
    this.countDownload();
  }

  /** Messages show only after the main button is pressed; until then it counts what is left. */
  showError(name: string): boolean {
    const c = this.formData.get(name);
    return !!c && c.invalid && this.submitted;
  }

  /** Gujarati text gets lang="gu", so screen readers and fonts treat it as Gujarati. */
  langOf(text: string | null | undefined): string | null {
    return text && /[\u0A80-\u0AFF]/.test(text) ? 'gu' : null;
  }

  /** The cropped photo chosen for a field, shown as a small preview. */
  photoOf(id: string): string | null {
    const v = this.formData.get(id)?.value;
    return typeof v === 'string' && v.startsWith('data:') ? v : null;
  }

  openPhotoPicker(id: string): void {
    document.getElementById('pf-' + id + '-file')?.click();
    this.posterExport.prepare(this.imageDraw?.nativeElement);
  }

  /** Bootstrap dialogs: remember what had focus when one opens, and go back to it when it closes. */

  /** Back to the poster as it was before anything was typed: drawn again, with an empty form. */
  async resetForm(): Promise<void> {
    this.stopLivePreview();
    if (this.drawing) await this.drawing;
    this.canDownload = false;
    this.downloaded = false;
    this.lastValues = null;
    this.submitted = false;
    if (this.pristine) {
      this.postDetails = JSON.parse(this.pristine);
    }
    // The same path as on opening: drawing and the form start together, and the drawing's
    // own reset at the end empties the dropdowns (they start out holding the sample text).
    await this.initialize();
    this.onPosterShown();
  }
  /** A photo was picked for a field: crop it to the photo's shape on the poster. */
  onFileChange(event: Event, fieldName: string, index: string): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/bmp', 'image/webp', 'image/svg+xml', 'image/tiff'];
    if (!allowed.includes(file.type)) {
      input.value = '';
      this.toastService.show(
        file.type.startsWith('image/') ? this.i18n.t('Choose a JPG, PNG or WebP photo.') : this.i18n.t('Choose a photo.'),
        { class: 'bg-danger', title: this.i18n.t('This file will not work') }
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const image = this.postDetails?.data[parseInt(index, 10)]?.image;
      const { w, h } = image ? this.commonService.calculateWH(image as ImageElement) : { w: 800, h: 800 };
      this.selectedImage = fieldName;
      const photo = await this.cropDialog.open(reader.result as string, w, h);
      if (photo) {
        this.formData.get(fieldName)?.setValue(photo);
        const fileControl = this.formData.get(fieldName + '-file');
        fileControl?.setValue('chosen');
        fileControl?.markAsTouched();
      }
      // Clear the picker either way, so the same file can be picked again.
      input.value = '';
    };
    reader.readAsDataURL(file);
  }

  /** Save the poster as a PNG, and count the download. */
  async capturePhoto(): Promise<void> {
    this.loaderService.show(0);
    let png: string;
    try {
      png = await this.posterExport.toPng(this.imageDraw.nativeElement);
    } catch (error) {
      this.loaderService.hide();
      console.error('Could not make the poster image', error);
      this.toastService.show(this.i18n.t('The poster was not saved. Try again.'), { class: 'bg-danger text-light' });
      return;
    }
    const link = document.createElement('a');
    link.href = png;
    link.download = `IMG-${new Date().toISOString().replace(/:/g, '-')}.png`;
    link.target = '_blank';
    document.body.appendChild(link); // Firefox needs it in the page
    link.click();
    link.remove();
    this.downloaded = true;
    this.loaderService.hide();
    this.toastService.show(this.i18n.t('Poster downloaded'), { class: 'bg-success text-light', delay: 3000 });
    this.countDownload();
  }

  private countDownload(): void {
    this.PS.countStep(this.imgParam, 'saved');
    this.PS.updateDownloadCounter(this.imgParam).subscribe({
      next: (post) => {
        if (!post) return;
        if (this.postDetails) this.postDetails.download_counter = post.download_counter;
        if (this.postDetailsDefault) this.postDetailsDefault.download_counter = post.download_counter;
        this.postStatus = 'Total Download: ' + post.download_counter;
      },
      error: (error) => {
        this.postStatus = undefined;
        console.error('Could not count the download:', error);
      },
    });
  }
  async checkDownload(t: string): Promise<boolean> {
    const baseUrl = this.i18n.inLink(`${this.baseUrl}poster/${this.postDetails?.id}`);
    const title = this.postDetails?.title.trim();
    const info = this.postDetails?.info.trim();
    switch (t) {
      case 'download':
        this.capturePhoto();
        break;
      case 'whatsapp':
        const whatsappUrl = `*${baseUrl}*\n\n*${title}*\n*_${info}_*\n\n${this.i18n.t('Open the link above to make your poster.\nShare it with others too.')}`;
        window.location.href = `whatsapp://send?text=${encodeURIComponent(
          whatsappUrl
        )}`;
        break;
      case 'facebook':
        const q = this.postDetails?.title + ' ' + this.postDetails?.info;
        const shareDialogUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
          baseUrl
        )}&quote=${encodeURIComponent(q)}`;
        window.open(shareDialogUrl, '_blank');
        break;
      default:
        this.capturePhoto();
        break;
    }
    return true;
  }

  getIdByControlName(controlName: string): string | null {
    const item = this.dataset.find(
      (field: any) => field.controlName === controlName
    );
    return item ? item.id : null;
  }
  getLuminance({ r, g, b }: { r: number; g: number; b: number }) {
    const srgb = [r, g, b].map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2];
  }
  hexToRGB(hex: string) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return { r, g, b };
  }
  // poster.component.ts

  /** The page's background: a dark colour from the poster, dark enough for white text. */
  fieldColor = '#3a3f4f';
  private colorKey(): string {
    return 'pp-color:' + (this.postDetailsDefault?.id || '');
  }

  async onImgLoad(imageUrl: string): Promise<void> {
    if (!this.isBrowser) return;
    try {
      const cols = await this.colorService.getColors(imageUrl, 10);
      if (!cols?.length) return;
      this.colors = cols.slice(2, 9);
      const byLight = this.colors
        .map((hex) => ({ hex, l: this.getLuminance(this.hexToRGB(hex)) }))
        .sort((x, y) => x.l - y.l);
      // The second darkest, as before (the darkest is often near black).
      const pick = (byLight[1] || byLight[0])?.hex;
      if (pick) {
        this.fieldColor = this.darkenForWhiteText(pick);
        // Next visit: the page opens in this colour at once.
        try { localStorage.setItem(this.colorKey(), this.fieldColor); } catch {}
      }
    } catch (err) {
      console.error('Color extraction failed', err);
    }
  }

  /** Mix a colour toward black until white text on it reaches 4.5:1 (WCAG AA). */
  private darkenForWhiteText(hex: string): string {
    let { r, g, b } = this.hexToRGB(hex);
    for (let i = 0; i < 20 && 1.05 / (this.getLuminance({ r, g, b }) + 0.05) < 4.5; i++) {
      r = Math.round(r * 0.9); g = Math.round(g * 0.9); b = Math.round(b * 0.9);
    }
    // Greyish colours turn muddy when darkened: use PostNew's dark blue instead.
    const spread = Math.max(r, g, b) - Math.min(r, g, b);
    if (spread < 18) return '#24356f';
    return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  // poster.component.ts
  async onThumbLoad(ev: Event) {
    await this.onImgLoad(this.imgUrl + this.postDetailsDefault.id + '?quality=100');
    await this.showPoster();
  }
  /** No preview image: go straight to the poster. */
  async onThumbError(event: Event) {
    await this.showPoster();
  }
  private async showPoster(): Promise<void> {
    await this.initialize();
    this.showThumbnail = false;
    // The page and its form wait for the poster's colours: without any, use plain ones.
    if (!this.colors.length) this.colors = ['#000000', '#FFFFFF', '#FFFFFF'];
    this.onPosterShown();
  }

}
