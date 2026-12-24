import { currentApiUrl } from 'src/app/common/helpers/api-url.helper';
import {
  AfterViewInit,
  Component,
  ElementRef,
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
import { FontService } from '../../common/services/fonts.service';
import { BaseUrlService } from '../../common/services/baseuri.service';
import { SEOService } from 'src/app/common/services/seo.service';
import { isPlatformBrowser, isPlatformServer } from '@angular/common';
import { usesTextLayout } from 'src/app/common/helpers/text-layout.helper';
import { applyTextDecor, applyTextRotation, layoutTextInto, syncTextBackground, usesTextDecor } from 'src/app/common/helpers/text-render.helper';
import { environment } from 'src/environments/environment';
import {
  BehaviorSubject,
  catchError,
  firstValueFrom,
  of,
  switchMap,
  tap,
} from 'rxjs';
import { TrackService } from 'src/app/common/services/track.service';
import {
  trigger,
  style,
  animate,
  transition,
  query,
  stagger,
  animateChild,
  group,
} from '@angular/animations';
import { ColorService } from 'src/app/common/services/color.service';
import { ElectionService } from '../../common/services/election.service';
import { ElectionPostDetailRestService } from 'src/app/common/services/election-post-detail-rest.service';
import {
  normalizePostTextData,
  sanitizeSvgTextAttributes,
} from 'src/app/common/helpers/svg-text-attributes.helper';
declare const bootstrap: any;
declare var FB: any;
interface MatchObject {
  components: string;
}
interface Subtable {
  substitutions: { [key: string]: boolean };
  match: MatchObject[];
}
interface FontStyles {
  [fontFamily: string]: Set<string>;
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
@Component({
  selector: 'app-poster',
  templateUrl: './poster.component.html',
  styleUrls: ['./poster.component.scss'],
  animations: [
    // Trigger to fade in each block one after another
    trigger('fadeInList', [
      transition('* => *', [
        // query all children with @fadeIn
        query('@fadeIn', stagger(200, animateChild()), { optional: true }),
      ]),
    ]),

    // Simple fade + slide up for single elements
    trigger('fadeIn', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(10px)' }),
        animate(
          '200ms ease-out',
          style({ opacity: 1, transform: 'translateY(0)' })
        ),
      ]),
    ]),
  ],
})
export class PosterComponent implements OnInit {
  isNotFound = false;
  isUnpublished = false;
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

  inputTextForm: FormGroup;
  formData: FormGroup;
  inputImageForm: FormGroup;

  downloaded: boolean = false;
  canDownload: boolean = false;

  textModal: any;
  textModalTitle: string | undefined = '';

  myInfo: any;
  encodedText = encodeURIComponent(
    "Hello, Hiren!\nI'm interested to create Poster Generate Link"
  );
  cropperModal: any;
  imageCropper: any;
  selectedImage: string = '';
  baseUrl: string;
  finalImage: any;
  pageLink: string = '';
  imgUrl = environment.MasterApi + '/thumb-images/';
  @ViewChild('imageDraw') imageDraw!: ElementRef<SVGElement | HTMLElement>;
  @ViewChild('textInput') textInput!: ElementRef;
  @ViewChild('imageInput') imageInput!: ElementRef;

  imgModalTitle: string = '';
  cropper!: Cropper;
  cropperModalTitle: string | undefined = '';
  facebookAccessToken: string | null = null;
  isInAppBrowser: boolean = false;
  POST_DETAILS_KEY = makeStateKey<PostDetails>('postDetails');
  isBrowser: boolean;
  thumbnailUrl: string | null = null;
  public showThumbnail = false;
  colors: string[] = [];
  private facebookSDKLoaded = new BehaviorSubject<boolean>(false);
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
    private fontService: FontService,
    private elementRef: ElementRef,
    private baseUrlService: BaseUrlService,
    private seoService: SEOService,
    @Inject(PLATFORM_ID) private platformId: Object,
    private transferState: TransferState,
    private trackService: TrackService,
    private colorService: ColorService,
    private electionService: ElectionService,
    private electionPostService: ElectionPostDetailRestService
  ) {
    this.inputTextForm = this.fb.group({
      text: ['', Validators.required],
    });
    this.inputImageForm = this.fb.group({
      image: [''],
    });
    this.formData = this.fb.group({});
    this.baseUrl = this.baseUrlService.getBaseUrl();
    this.isBrowser = isPlatformBrowser(this.platformId);
  }

  async ngOnInit(): Promise<void> {
    // --- 1) SERVER: init SEO, set defaults, fetch post, then override via changeMetadataDynamically() ---
    if (isPlatformServer(this.platformId)) {
      // 1a) kick off any default SEO (fonts, baseline tags, etc)
      await this.seoService.initSEO();

      // 1b) pull in any static data from your route config
      const data = await firstValueFrom(this.route.data);
      this.titleService.setTitle(data['title'] || 'Poster Download');
      this.metaService.updateTag({
        name: 'description',
        content:
          data['description'] || 'Discover our web app for generating posters…',
      });
      this.metaService.updateTag({
        name: 'keywords',
        content:
          data['keywords'] ||
          'poster generation, campaign, festival, customization…',
      });
      this.metaService.updateTag({
        name: 'robots',
        content: data['robots'] || 'index, follow',
      });
      this.metaService.updateTag({
        property: 'og:title',
        content: data['og:title'] || 'Default OG title',
      });
      this.metaService.updateTag({
        property: 'og:description',
        content: data['og:description'] || 'Default OG description',
      });
      this.metaService.updateTag({
        property: 'og:image',
        content:
          data['og:image'] ||
          'https://api.postnew.in/api/v1/img/uploads/wLmyK?quality=30',
      });

      // 1c) read the :img param once
      const params = await firstValueFrom(this.route.paramMap);
      const id = params.get('img');
      if (id) {
        // fetch the real post from your service
        try {
           this.postDetailsDefault = await firstValueFrom(this.electionPostService.getPostById(id));
        } catch (e) {
           this.postDetailsDefault = await firstValueFrom(this.PS.getPostById(id));
        }
        if (this.postDetailsDefault) {
          normalizePostTextData(this.postDetailsDefault);
          // now override all SEO tags with the actual post data
          await this.changeMetadataDynamically();
          // stash for the browser to hydrate
          this.transferState.set(
            this.POST_DETAILS_KEY,
            this.postDetailsDefault
          );
        }
      }

      // done—no need to run the client pipeline on server
      return;
    }

    // --- 2) BROWSER: reuse TransferState + RxJS load & render pipeline ---
    if (this.isBrowser) {
      this.detectInAppBrowser();
      await this.seoService.initSEO();
      // hydrate from TransferState if present
      const saved = this.transferState.get(this.POST_DETAILS_KEY, null as any);
      if (saved) {
        this.postDetailsDefault = normalizePostTextData(saved);
        this.transferState.remove(this.POST_DETAILS_KEY);
      }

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
                  return this.electionPostService.getPostById(id).pipe(
                    catchError(() => this.PS.getPostById(id))
                  );
                })
              );
            }
            if (
              this.postDetailsDefault &&
              !this.postDetailsDefault.deleted &&
              this.postDetailsDefault.published
            ) {
              return of(this.postDetailsDefault);
            }
            // Try election service first for election IDs, then fallback to regular posters
            return this.electionPostService.getPostById(id).pipe(
                catchError(() => this.PS.getPostById(id))
            );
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
            this.isNotFound = true;
            console.error('Error fetching post:', err);
            this.postStatus = 'Error loading image';
            return of(null);
          })
        )
        .subscribe();

      this.myInfo = new bootstrap.Modal(document.getElementById('myInfo')!, {
        focus: false,
        keyboard: false,
        static: false,
      });
    }
  }

  private async setupThumbnail() {
    if (!this.postDetailsDefault) return;
    // construct the URL
    this.thumbnailUrl =
      this.imgUrl + this.postDetailsDefault.id + '?quality=100';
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
    const author = 'Hiren Sojitra';
    const siteName = 'PostNew';
    const twitterUsername = '@Sojitra_Hiren';
    const imageUrl = `${this.imgUrl}${id}`;
    const postUrl = `https://www.postnew.in/poster/${id}`;
    const locale = 'en_US';

    // Set the document title and description
    this.titleService.setTitle(title);
    this.metaService.updateTag({ name: 'description', content: info });

    // Open Graph metadata
    this.metaService.updateTag({ property: 'og:title', content: title });
    this.metaService.updateTag({ property: 'og:description', content: info });
    this.metaService.updateTag({ property: 'og:image', content: imageUrl });
    this.metaService.updateTag({ property: 'og:url', content: postUrl });
    this.metaService.updateTag({ property: 'og:type', content: 'poster' }); // Assuming the content is an article
    this.metaService.updateTag({ property: 'og:site_name', content: siteName });
    this.metaService.updateTag({ property: 'og:locale', content: locale });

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
    this.metaService.updateTag({
      property: 'twitter:site',
      content: twitterUsername,
    });
    this.metaService.updateTag({
      property: 'twitter:creator',
      content: twitterUsername,
    });

    // Canonical URL (SEO best practice)
    this.metaService.updateTag({ rel: 'canonical', href: postUrl });
  }

  async getPostById(): Promise<void> {
    const post: PostDetails = this.postDetailsDefault;
    if (!post) return;
    try {
      this.postDetails = post;
      const p = JSON.parse(JSON.stringify(post));
      this.isDeleted = post.deleted;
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
    this.textModal = new bootstrap.Modal(
      document.getElementById('textModal')!,
      { focus: false, keyboard: false, static: false }
    );
    this.textModal._element.addEventListener('hide.bs.modal', () => {
      this.inputTextForm.reset();
    });
    this.textModal._element.addEventListener('show.bs.modal', () => {});
    this.textModal._element.addEventListener('shown.bs.modal', () => {
      this.textInput.nativeElement.focus();
    });

    this.cropperModal = new bootstrap.Modal(
      document.getElementById('cropperModal')!,
      { focus: false, keyboard: false, static: false }
    );
    this.cropperModal._element.addEventListener('hide.bs.modal', () => {
      if (this.cropper) {
        this.cropper.destroy();
      }
    });
    this.cropperModal._element.addEventListener('show.bs.modal', () => {});
    this.imageCropper = new bootstrap.Modal(
      document.getElementById('imageCropper')!,
      { focus: false, keyboard: false, static: false }
    );
    this.imageCropper._element.addEventListener('hide.bs.modal', () => {
      if (this.cropper) {
        this.cropper.destroy();
      }
    });
    this.imageCropper._element.addEventListener('show.bs.modal', () => {});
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
    try {
      await Promise.all([this.drawSVG(), this.buildForm()]);
    } catch (error) {
      console.error('An error occurred during initialization:', error);
    }
  }
  async drawSVG() {
    this.dataset = [];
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
          ? this.dataset[s]?.id || Math.random().toString(36).substr(2, 9)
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
              if (this.dataset[s] == undefined && item.editable) {
                this.dataset.push({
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
              } else {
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
                if (this.dataset[s] == undefined && item.editable) {
                  this.dataset.push({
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
                } else {
                }
                return element as any;
              }
            }
            break;
          default:
            console.log('Element data not found');
            break;
        }
      });
      // Wait for boxed text, so a download never catches it half drawn.
      await Promise.all(textJobs.map((j) => j.catch((e) => console.error('Text drawing failed:', e))));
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
      // data.value now holds the display name (not an ID), so set the SVG text directly.
      // Also try to find a full match by name as a safety check.
      if (data.value) {
        const nameKey = data.lang == 'gu' ? 'gu_name' : 'name';
        const matched = (this.apiData[key] || []).find(
          (item) => item[nameKey] === data.value || String(item.id) === String(data.value)
        );
        this.renderer.setValue(
          data.text,
          matched ? matched[nameKey] : data.value
        );
        const boxed = this.boxedTexts[key];
        if (boxed) {
          await this.relayoutText(boxed, matched ? matched[nameKey] : data.value);
        }
      }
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
    Object.keys(this.formData.controls).forEach((key) => {
      this.formData.get(key) && this.formData.removeControl(key);
    });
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
            this.formData.addControl(
              field.id,
              this.fb.control('', Validators.required)
            );
            this.formData.get(field.id)?.valueChanges.subscribe((v) => {
              textData.text = v;
              field.value = v;
            });
          }
        } else if (field.type === 'select') {
          const textData = this.postDetails.data.filter(
            (_, i) => i === index
          )[0]?.text;
          if (textData) {
            const c = this.formData.addControl(
              field.id,
              this.fb.control(field.value, Validators.required)
            );
            this.formData.get(field.id)?.valueChanges.subscribe((v) => {
              let displayText = v;
              if (field.controlName && this.apiData[field.controlName]) {
                const matched = this.apiData[field.controlName].find((item: any) => String(item.id) === String(v));
                if (matched) {
                  displayText = field.lang === 'gu' ? matched.gu_name : matched.name;
                }
              }
              textData.text = displayText;
              field.value = v;
            });
            if (field.dependency && field.controlName && field.api) {
              selectData[field.controlName] = {
                title: field.title,
                control: this.formData.get(field.id) as FormControl,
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
            this.formData.addControl(
              field.id,
              this.fb.control('')
            );
            this.formData.addControl(
              field.id + '-file',
              this.fb.control('', Validators.required)
            );
            this.formData.get(field.id)?.valueChanges.subscribe((v) => {
              if (v) {
                textData.imageUrl = v;
                field.value = v;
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
        selectData[selectData[key].dependency].control.valueChanges.subscribe(
          async (value) => {
            if (value) {
              const dependentApi = `${s.api}${value}`;
              await this.fetchDataFromAPI(dependentApi, key);
            }
          }
        );
      } else {
        console.warn(
          `Dependency "${selectData[key].dependency}" for "${key}" is invalid or not found.`
        );
      }
    }
    if (this.postDetails && this.postDetails.track) {
      // Add a mobile control to the form. You can add additional validators if needed.
      this.formData.addControl(
        'mobile',
        new FormControl('', [
          Validators.required,
          Validators.pattern(/^\+?[0-9]{10,15}$/),
        ])
      );
      // The visitor must agree before their details are saved (see the notice on the form).
      this.formData.addControl('consent', new FormControl(false, [Validators.requiredTrue]));
    }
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
  setText() {
    this.inputTextForm.reset();
    const i = this.selectedIndex;
    if (i !== null) {
      const t = this.postDetails?.data[i].text?.text;
      const dt = this.postDetailsDefault?.data[i].text?.text;
      let v = t == dt ? '' : t;
      this.inputTextForm.get('text')?.setValue(v);
      this.textInput.nativeElement.placeholder = dt;
      this.textModalTitle = this.postDetails?.data[i].title || undefined;
      this.textModal.show();
    }
  }
  setImage() {
    this.inputImageForm.reset();
    const i = this.selectedIndex;
    if (i !== null) {
      const t = this.postDetails?.data[i].image?.imageUrl;
      const dt = this.postDetailsDefault?.data[i].image?.imageUrl;
      let v = t == dt ? dt : t;
      this.inputImageForm.get('image')?.setValue(v);
      this.cropperModalTitle = this.postDetails?.data[i].title || undefined;
      this.cropperModal.show();
    }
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
  async fetchDataFromAPI(apiUrl: string, controlName: string): Promise<void> {
    try {
      const id = this.getIdByControlName(controlName);
      const data = await this.http.get<any[]>(currentApiUrl(apiUrl)).toPromise();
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
    if (this.formData.valid) {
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
                valueToStore = field.lang === 'gu' ? matched.gu_name : matched.name;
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
      this.formData.reset({}, { emitEvent: false });
    }
  }
  onFileChange(event: any, fieldName: string, index: string): void {
    const i = parseInt(index, 10);
    if (event.target.files.length > 0) {
      const file = event.target.files[0];
      const fileType = file.type;
      if (fileType.startsWith('image/')) {
        if (
          fileType === 'image/jpeg' ||
          fileType === 'image/png' ||
          fileType === 'image/gif' ||
          fileType === 'image/bmp' ||
          fileType === 'image/webp' ||
          fileType === 'image/svg+xml' ||
          fileType === 'image/tiff'
        ) {
          const reader = new FileReader();
          reader.onload = (e) => {
            const imageSrc = e.target?.result as string;
            this.imageCropper.show();
            // Initialize Cropper
            const imageData = this.postDetails?.data[i].image;
            let h = 320;
            let w = 320;
            let cH = 320;
            let cW = 320;
            if (this.postDetails?.data[i].image) {
              const newWH = this.commonService.calculateWH(
                imageData as ImageElement
              );
              w = newWH.w;
              h = newWH.h;
            }
            const cropperElement = document.getElementById(
              'imageToCropped'
            ) as HTMLImageElement;
            this.cropper = new Cropper(cropperElement, {
              scalable: true,
              viewMode: 3,
              crop: (event) => {},
              autoCropArea: 1, // Ensure the initial crop area covers the entire image
              dragMode: 'move', // Allow dragging to move the image within the container
              responsive: true, // Update crop box on resize
              cropBoxResizable: false, // Disable resizing the crop box
              minCropBoxWidth: cW,
              minCropBoxHeight: cH,
              minContainerWidth: 320,
              minContainerHeight: 320,
              aspectRatio: w / h,
            });
            this.cropper.replace(imageSrc);
            this.selectedImage = fieldName;
          };
          reader.readAsDataURL(file);
        } else {
          this.toastService.show('Please select image type.', {
            class: 'bg-danger',
            title: 'Invalid Image Type',
          });
        }
      } else {
        this.toastService.show('Please select valid file format.', {
          class: 'bg-danger',
          title: 'Invalid File Format',
        });
      }
    }
  }
  resetForm() {
    this.canDownload = false;
    // Deep-restore postDetails from the original template snapshot so that
    // text/image mutations from a previous generation don't bleed into the next.
    if (this.postDetailsDefault) {
      this.postDetails = JSON.parse(JSON.stringify(this.postDetailsDefault));
    }
    this.formData.reset({}, { emitEvent: false });
    // Rebuild form bindings to point at the freshly restored postDetails objects.
    this.buildForm();
  }
  async checkDownload(t: string): Promise<boolean> {
    const baseUrl = `${this.baseUrl}poster/${this.postDetails?.id}`;
    const title = this.postDetails?.title.trim();
    const info = this.postDetails?.info.trim();
    switch (t) {
      case 'download':
        this.capturePhoto();
        break;
      case 'whatsapp':
        const whatsappUrl = `*${baseUrl}*\n\n*${title}*\n*_${info}_*\n\nપોસ્ટર બનાવવા ઉપરની લિંક ક્લિક કરો\nઅન્ય સબંધિત વ્યક્તિ ને પણ શેર કરો.`;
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
  async capturePhoto(share?: boolean) {
    this.loaderService.show(0);
    const svgElement = this.imageDraw.nativeElement;
    const viewBoxAttr = svgElement.getAttribute('viewBox') || '';
    const viewBoxValues = viewBoxAttr.split(' ').map(Number);
    const viewBoxWidth = viewBoxValues[2];
    const viewBoxHeight = viewBoxValues[3];

    // Create a new canvas element
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    // Set canvas dimensions to match the viewBox dimensions
    canvas.width = viewBoxWidth;
    canvas.height = viewBoxHeight;
    const image = new Image();

    // Create a new XMLSerializer object to serialize the SVG element
    const serializer = new XMLSerializer();

    let svgObjectUrl = '';
    try {
      const fontFamilies = this.getFontStylesFromSVG(svgElement);
      await this.loadFonts(fontFamilies);
      const svgString = serializer.serializeToString(svgElement);
      // iOS fix: btoa() on large SVG strings can fail due to memory limits.
      // Use Blob + createObjectURL instead. Revoke after load to free memory.
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      svgObjectUrl = URL.createObjectURL(svgBlob);
      image.src = svgObjectUrl;
    } catch (error) {
      // Without this the loader would stay on and block the page.
      this.loaderService.hide();
      console.error('Could not prepare the poster image (capturePhoto)', error);
      return;
    }
    image.onload = async () => {
      URL.revokeObjectURL(svgObjectUrl); // free memory after load
      context?.drawImage(image, 0, 0);
      const dataURL = canvas.toDataURL('image/png');
      const timestamp = new Date().toISOString().replace(/:/g, '-');
      const fileName = `IMG-${timestamp}.png`;
      const link = document.createElement('a');
      link.href = dataURL;
      this.finalImage = dataURL;
      link.download = fileName;
      this.downloaded = true;
      link.target = '_blank'; // Try to open in new tab
      document.body.appendChild(link); // Required for Firefox
      link.click();
      await this.PS.updateDownloadCounter(this.imgParam).subscribe(
        (post) => {
          if (post) {
            const p = JSON.parse(JSON.stringify(post));
            if (this.postDetails) this.postDetails.download_counter = post.download_counter;
            if (this.postDetailsDefault) this.postDetailsDefault.download_counter = post.download_counter;
            this.postStatus = 'Total Download: ' + post.download_counter;
            this.resetForm();
          } else {
          }
          document.body.removeChild(link);
        },
        (error) => {
          document.body.removeChild(link);
          this.postStatus = undefined;
          console.error('Error fetching post:', error);
        }
      );
      this.loaderService.hide();
    };
    image.onerror = () => {
      URL.revokeObjectURL(svgObjectUrl);
      this.loaderService.hide();
      console.error('Failed to load SVG image for capture');
    };
  }
  async facebookPhoto() {
    if (!this.facebookAccessToken) {
      this.loginWithFacebook();
      return;
    }
    this.loaderService.show(0);
    const svgElement = this.imageDraw.nativeElement;
    const viewBoxAttr = svgElement.getAttribute('viewBox') || '';
    const viewBoxValues = viewBoxAttr.split(' ').map(Number);
    const viewBoxWidth = viewBoxValues[2];
    const viewBoxHeight = viewBoxValues[3];

    // Create a new canvas element
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    // Set canvas dimensions to match the viewBox dimensions
    canvas.width = viewBoxWidth;
    canvas.height = viewBoxHeight;
    const image = new Image();

    // Create a new XMLSerializer object to serialize the SVG element
    const serializer = new XMLSerializer();

    try {
      const fontFamilies = this.getFontStylesFromSVG(svgElement);
      await this.loadFonts(fontFamilies);
      const svgString = serializer.serializeToString(svgElement);
      image.src =
        'data:image/svg+xml;base64,' +
        btoa(unescape(encodeURIComponent(svgString)));
    } catch (error) {
      // Without this the loader would stay on and block the page.
      this.loaderService.hide();
      console.error('Could not prepare the poster image (facebookPhoto)', error);
      return;
    }
    image.onerror = () => {
      this.loaderService.hide();
      console.error('Failed to load SVG image (facebookPhoto)');
    };
    image.onload = async () => {
      context?.drawImage(image, 0, 0);
      const dataURL = canvas.toDataURL('image/png');
      const timestamp = new Date().toISOString().replace(/:/g, '-');
      const fileName = `IMG-${timestamp}.png`;
      const link = document.createElement('a');
      link.href = dataURL;
      this.finalImage = dataURL;
      link.download = fileName;
      const textElements = svgElement.querySelectorAll('text');
      context &&
        textElements.forEach((text) => {
          const fontFamily = text.getAttribute('font-family') || 'Arial'; // Default to Arial if font-family is not specified
          const fontSize = parseFloat(text.getAttribute('font-size') || '16'); // Default font size to 16 if not specified
          context.font = `${fontSize}px ${fontFamily}`;
        });
      this.downloaded = true;
      // Convert image data URL to Blob
      const blob = this.dataURLtoBlob(this.finalImage);
      // Create a FormData object for the POST request
      const formData = new FormData();
      formData.append('access_token', this.facebookAccessToken);
      formData.append('message', this.postDetails.info);
      formData.append('source', blob, 'image.png');

      await this.http
        .post(`https://graph.facebook.com/v14.0/me/photos`, formData)
        .subscribe(
          async (response) => {
            await this.PS.updateDownloadCounter(this.imgParam).subscribe(
              (post) => {
                if (post) {
                  const p = JSON.parse(JSON.stringify(post));
                  if (this.postDetails) this.postDetails.download_counter = post.download_counter;
                  if (this.postDetailsDefault) this.postDetailsDefault.download_counter = post.download_counter;
                  this.postStatus = 'Total Download: ' + post.download_counter;
                  this.resetForm();
                  this.facebookAccessToken = null;
                } else {
                }
              },
              (error) => {
                this.postStatus = undefined;
                console.error('Error fetching post:', error);
              }
            );
            console.log('Successfully posted to Facebook:', response);
            this.postStatus = 'Image posted successfully to Facebook!';
          },
          (error) => {
            console.error('Error posting to Facebook:', error);
            this.postStatus = 'Failed to post image to Facebook.';
          }
        );
      this.loaderService.hide();
    };
  }
  loginWithFacebook(): void {
    this.facebookSDKLoaded.subscribe((loaded) => {
      if (loaded) {
        FB.login(
          (response: any) => {
            if (response.authResponse) {
              this.facebookAccessToken = response.authResponse.accessToken;
              console.log('Facebook Access Token:', this.facebookAccessToken);
              // Now you can use this.facebookAccessToken in your facebookPhoto() method.
            } else {
              console.error('User cancelled login or did not fully authorize.');
            }
          },
          { scope: 'public_profile,email' }
        ); // Adjust scopes as needed
      }
    });
  }
  private dataURLtoBlob(dataURL: string): Blob {
    const [header, base64Data] = dataURL.split(',');
    const mime = header.match(/:(.*?);/)![1];
    const binary = atob(base64Data);
    const array = [];
    for (let i = 0; i < binary.length; i++) {
      array.push(binary.charCodeAt(i));
    }
    return new Blob([new Uint8Array(array)], { type: mime });
  }
  getFontStylesFromSVG(svgElement: SVGElement | HTMLElement): FontStyles {
    const textElements = svgElement.querySelectorAll('text');
    const fontStyles: FontStyles = {}; // Initialize as an empty object
    textElements.forEach((text) => {
      const fontFamily = text.getAttribute('font-family');
      const fontWeight = text.getAttribute('font-weight') || 'normal'; // Default to 'normal' if font-weight is not specified
      if (fontFamily) {
        // Extract font family name from the attribute value
        const fontFamilyName = fontFamily
          .split(',')[0]
          .replace(/['"]/g, '')
          .trim(); // Remove single or double quotes and extra spaces
        if (!fontStyles[fontFamilyName]) {
          fontStyles[fontFamilyName] = new Set<string>();
        }
        fontStyles[fontFamilyName].add(fontWeight);
      }
    });
    return fontStyles;
  }
  async loadFonts(fontStyles: FontStyles) {
    const svg = this.imageDraw.nativeElement;
    let svgDefs =
      (svg.querySelector('defs') as SVGDefsElement) ||
      svg.appendChild(
        document.createElementNS('http://www.w3.org/2000/svg', 'defs')
      );

    let styleElement = svgDefs.querySelector('style') as any | null;
    if (!styleElement) {
      styleElement = document.createElementNS(
        'http://www.w3.org/2000/svg',
        'style'
      );
      svgDefs.appendChild(styleElement);
    }

    const addedRules = new Set<string>();

    for (const [fontFamily, fontWeights] of Object.entries(fontStyles)) {
      for (const fontWeight of fontWeights) {
        const fontPath = this.fontService.getFontPath(fontFamily, fontWeight);
        const fontData = await this.loadFontAsBase64(
          `assets/fonts/${fontPath}.ttf`
        );
        const fontFaceRule = `@font-face {
          font-family: '${fontFamily}';
          font-style: normal;
          font-weight: ${fontWeight};
          font-stretch: 100%;
          font-display: swap;
          src: url(data:font/truetype;base64,${fontData}) format('truetype');
        }`;

        if (!addedRules.has(fontFaceRule)) {
          styleElement.textContent += fontFaceRule;
          addedRules.add(fontFaceRule);
        }
      }
    }
  }
  async loadFontAsBase64(fontUrl: string): Promise<string> {
    const response = await fetch(fontUrl);
    const fontData = await response.arrayBuffer();
    return btoa(
      new Uint8Array(fontData).reduce(
        (data, byte) => data + String.fromCharCode(byte),
        ''
      )
    );
  }
  async shareOnFacebook(): Promise<void> {
    this.loaderService.show(0);
    const svgElement = this.imageDraw.nativeElement;
    const viewBoxAttr = svgElement.getAttribute('viewBox') || '';
    const viewBoxValues = viewBoxAttr.split(' ').map(Number);
    const viewBoxWidth = viewBoxValues[2];
    const viewBoxHeight = viewBoxValues[3];

    // Create a canvas element matching the SVG viewBox dimensions
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    canvas.width = viewBoxWidth;
    canvas.height = viewBoxHeight;
    const image = new Image();

    // Serialize the SVG into a string and load it as an image
    const serializer = new XMLSerializer();
    try {
      const fontFamilies = this.getFontStylesFromSVG(svgElement);
      await this.loadFonts(fontFamilies);
      const svgString = serializer.serializeToString(svgElement);
      image.src =
        'data:image/svg+xml;base64,' +
        btoa(unescape(encodeURIComponent(svgString)));

    } catch (error) {
      // Without this the loader would stay on and block the page.
      this.loaderService.hide();
      console.error('Could not prepare the poster image (shareOnFacebook)', error);
      return;
    }
    image.onerror = () => {
      this.loaderService.hide();
      console.error('Failed to load SVG image (shareOnFacebook)');
    };
    image.onload = async () => {
      // Draw the SVG image onto the canvas and get the data URL of the PNG image
      context?.drawImage(image, 0, 0);
      const dataURL = canvas.toDataURL('image/png');
      this.finalImage = dataURL;

      // Optionally update your download counter
      this.PS.updateDownloadCounter(this.imgParam).subscribe(
        (post) => {
          if (post) {
            this.postStatus = 'Total Download: ' + post.download_counter;
            this.resetForm();
          }
        },
        (error) => {
          this.postStatus = undefined;
          console.error('Error fetching post:', error);
        }
      );

      this.loaderService.hide();

      // Call FB.ui and include the image (finalImage) along with other text content
      (window as any).FB.ui(
        {
          method: 'feed',
          link: this.pageLink, // The URL your shared post will link to
          picture: this.finalImage, // The generated image from your SVG (ensure it's accessible)
          name: 'Check out my Poster', // Title for the shared post
          caption: 'My Poster Creation', // A short caption
          description:
            'I created this poster with awesome features. Take a look!',
        },
        (response: any) => {
          if (response && !response.error_message) {
            console.log('Posted successfully.');
          } else {
            console.error('Error while posting:', response.error_message);
          }
        }
      );
    };
  }

  async onTextSubmit() {
    if (this.selectedIndex !== null && this.postDetails?.data) {
      this.postDetails.data = this.postDetails.data.map((item, index) => {
        if (index === this.selectedIndex && item.text) {
          let v = this.inputTextForm.get('text')?.value;
          if (this.selectedID) {
            const elementToChange = this.elementRef.nativeElement.querySelector(
              `[data-id="${this.selectedID}"]`
            );
            if (elementToChange) {
              const filteredItems = this.dataset.filter(
                (item) => item.id === this.selectedID
              );
              if (filteredItems[0]) {
                filteredItems[0].value = v || item.text.text;
              }
            }
          }
          return { ...item, text: { ...item.text, text: v } };
        }
        return item;
      });
    }
    await this.drawSVG();
    this.textModal.hide();
  }
  handleImageInputChange(event: Event): void {
    const inputElement = event.target as HTMLInputElement;
    const file = inputElement.files?.[0];
    if (file) {
      const fileType = file.type;
      if (fileType.startsWith('image/')) {
        // The file is an image
        if (
          fileType === 'image/jpeg' ||
          fileType === 'image/png' ||
          fileType === 'image/gif' ||
          fileType === 'image/bmp' ||
          fileType === 'image/webp' ||
          fileType === 'image/svg+xml' ||
          fileType === 'image/tiff'
        ) {
          const reader = new FileReader();
          reader.onload = (e) => {
            const imageSrc = e.target?.result as string;
            // Open Bootstrap modal dialog with Cropper
            const selectedItem = this.dataset.find(
              (item) => item.id === this.selectedImage
            );
            let w = 320;
            let h = 320;
            let cW = 320;
            let cH = 320;
            if (selectedItem) {
              const index = parseInt(selectedItem.index, 10);
              if (this.postDetails?.data[index].image) {
                const newWH = this.commonService.calculateWH(
                  this.postDetails?.data[index].image as ImageElement
                );
                w = newWH.w;
                h = newWH.h;
              }
            }
            this.cropperModal.show();
            // Initialize Cropper
            const cropperElement = document.getElementById(
              'cropper'
            ) as HTMLImageElement;
            this.cropper = new Cropper(cropperElement, {
              scalable: true,
              viewMode: 3, // Ensure the crop box is always within the container
              crop: (event) => {},
              autoCropArea: 1, // Ensure the initial crop area covers the entire image
              dragMode: 'move', // Allow dragging to move the image within the container
              responsive: true, // Update crop box on resize
              cropBoxResizable: false, // Disable resizing the crop box
              minCropBoxWidth: cW,
              minCropBoxHeight: cH,
              minContainerWidth: 320,
              minContainerHeight: 320,
              aspectRatio: w / h,
            });
            this.cropper.replace(imageSrc);
          };
          reader.readAsDataURL(file);
        } else {
          this.toastService.show('Please select image type.', {
            class: 'bg-danger',
            title: 'Invalid Image Type',
          });
        }
      } else {
        this.toastService.show('Please select valid file format.', {
          class: 'bg-danger',
          title: 'Invalid File Format',
        });
      }
    }

    if (file && (file.type === 'image/jpeg' || file.type === 'image/png')) {
    } else {
    }
  }
  async onImageSubmit() {
    this.handleCropEvent();
    if (this.selectedIndex !== null && this.postDetails?.data) {
      this.postDetails.data = this.postDetails.data.map((item, index) => {
        if (index === this.selectedIndex && item.image) {
          let v = this.inputImageForm.get('image')?.value;
          if (this.selectedID) {
            const elementToChange = this.elementRef.nativeElement.querySelector(
              `[data-id="${this.selectedID}"]`
            );
            if (elementToChange) {
              const filteredItems = this.dataset.filter(
                (item) => item.id === this.selectedID
              );
              if (filteredItems[0]) {
                filteredItems[0].value = v || item.image.imageUrl;
              }
            }
          }
          return { ...item, image: { ...item.image, imageUrl: v } };
        }
        return item;
      });
    }
    await this.drawSVG();
    this.cropperModal.hide();
  }
  handleCropEvent(): void {
    if (this.cropper) {
      const selectedItem = this.dataset.find(
        (item) => item.id === this.selectedImage
      );
      let w = 800;
      let h = 800;
      if (selectedItem) {
        const index = parseInt(selectedItem.index, 10);
        if (this.postDetails?.data[index].image) {
          const newWH = this.commonService.calculateWH(
            this.postDetails?.data[index].image as ImageElement
          );
          w = newWH.w;
          h = newWH.h;
        }
      }
      const croppedCanvas = this.cropper.getCroppedCanvas();
      const resizedCanvas = document.createElement('canvas');
      const resizedContext = resizedCanvas.getContext('2d')!;
      resizedCanvas.width = w;
      resizedCanvas.height = h;
      resizedContext.drawImage(croppedCanvas, 0, 0, w, h);
      const resizedImageData = resizedCanvas.toDataURL('image/png'); // Adjust format as needed
      this.inputImageForm.get('image')?.setValue(resizedImageData);
    }
  }
  openImageCropperDialog(): void {
    const inputElement = this.imageInput.nativeElement;
    if (inputElement) {
      inputElement.click(); // Trigger click on the hidden file input
      inputElement.value = null;
    }
    this.cropperModal.hide();
  }
  handleSelectedEvent(): void {
    if (this.cropper) {
      const selectedItem = this.dataset.find(
        (item) => item.id === this.selectedImage
      );
      let w = 800;
      let h = 800;
      if (selectedItem) {
        const index = parseInt(selectedItem.index, 10);
        if (this.postDetails?.data[index].image) {
          const newWH = this.commonService.calculateWH(
            this.postDetails?.data[index].image as ImageElement
          );
          w = newWH.w;
          h = newWH.h;
        }
      }
      const croppedCanvas = this.cropper.getCroppedCanvas();
      const resizedCanvas = document.createElement('canvas');
      const resizedContext = resizedCanvas.getContext('2d')!;
      resizedCanvas.width = w;
      resizedCanvas.height = h;
      resizedContext.drawImage(croppedCanvas, 0, 0, w, h);
      const resizedImageData = resizedCanvas.toDataURL('image/png');
      if (selectedItem) {
        const index = parseInt(selectedItem.index, 10); // Parse index to integer
        if (!isNaN(index) && this.postDetails?.data) {
          this.formData.get(this.selectedImage)?.setValue(resizedImageData);
          this.imageCropper.hide();
        }
      }
    }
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

  async onImgLoad(imageUrl: string, ev: Event): Promise<void> {
    if (!this.isBrowser) return;

    const imgEl = ev.target as HTMLElement;
    const container = imgEl.closest('.poster-container') as HTMLElement;
    if (!container) return;

    try {
      const cols = await this.colorService.getColors(imageUrl, 10);
      if (!cols?.length) return;
      this.colors = cols.slice(2, 9);

      const palette = this.colors;
      const withLuminance = palette.map((hex) => {
        const rgb = this.hexToRGB(hex);
        const luminance = this.getLuminance(rgb);
        return { hex, luminance };
      });

      withLuminance.sort((a, b) => a.luminance - b.luminance);

      const darkest = withLuminance[1].hex;
      const lightest = withLuminance[withLuminance.length - 1].hex;
      container.style.backgroundColor = darkest || '';
      container.style.color = lightest;
      container
        .querySelectorAll('img')
        .forEach(
          (img: any) => (
            (img.style.boxShadow = `0 0.5rem 1rem ${lightest}`), 'important'
          )
        );
    } catch (err) {
      console.error('Color extraction failed', err);
    }
  }

  async getColors(image: string, count: number) {
    try {
      return await this.colorService.getColors(image, count);
    } catch {
      return [];
    }
  }
  // poster.component.ts
  async onThumbLoad(ev: Event) {
    await this.onImgLoad(
      this.imgUrl + this.postDetailsDefault.id + '?quality=100',
      ev
    );
    await this.initialize();
    this.showThumbnail = false;
  }
  fallbackUrl = 'assets/images/svg/logo-large.svg';
  async onThumbError(event: Event) {
    const img = event.target as HTMLImageElement;
    // prevent infinite loop if your fallback also fails
    if (img.src !== this.fallbackUrl) {
      img.src = this.fallbackUrl;
      img.classList.remove('opacity-75'); // if you want different styling
    }
    await this.initialize();
    this.showThumbnail = false;
    this.colors = ['#000000', '#FFFFFF', '#FFFFFF'];
  }

  trackByFn(index: number, item: any): string {
    return item.id; // Assuming 'id' is a unique identifier for each item in the dataset
  }
}
