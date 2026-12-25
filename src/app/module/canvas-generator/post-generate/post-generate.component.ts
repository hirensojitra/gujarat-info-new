import { textBackgroundFormConfig, textLayoutFormConfig } from 'src/app/common/helpers/text-layout.helper';
import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  Validators,
} from '@angular/forms';
import {
  CircleProperties,
  EllipseProperties,
  ImageElement,
  LineProperties,
  PostCategory,
  PostDetails,
  PostSubcategory,
  RectProperties,
  SvgProperties,
  TextElement,
} from 'src/app/common/interfaces/image-element';
import { ColorService } from 'src/app/common/services/color.service';
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { ActivatedRoute, Router } from '@angular/router';
import { FontService } from 'src/app/common/services/fonts.service';
import { HttpClient, HttpContext } from '@angular/common/http';
import { ToastService } from 'src/app/common/services/toast.service';
import { animate, style, transition, trigger } from '@angular/animations';
import { PostThumbService } from 'src/app/common/services/post-thumb.service';
import { Observable, Subject, of, Subscription } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, finalize, map, shareReplay, take } from 'rxjs/operators';
import { Title } from '@angular/platform-browser';
import { SvgResponseDirective } from 'src/app/common/directives/svg-response.directive';
import { SKIP_GLOBAL_LOADER } from 'src/app/common/interceptor/http-loader.interceptor';
import { sizedImageUrl } from 'src/app/common/helpers/image-url.helper';
import { currentApiUrl } from 'src/app/common/helpers/api-url.helper';
import { isDistrictList, placeName, placesUrl } from 'src/app/common/helpers/place.helper';
import { HOME_STATE } from 'src/app/common/i18n/languages';
import { IndianState, StateLanguage, StatesService } from 'src/app/common/services/states.service';
import { CategoryService } from 'src/app/common/services/category.service';
import { NewPostDetailService } from 'src/app/common/services/new-post-detail.service';
import { normalizeFontSizeAdjust, normalizePostTextData } from 'src/app/common/helpers/svg-text-attributes.helper';
import { I18n } from 'src/app/common/i18n/i18n.service';
interface FontStyles {
  [fontFamily: string]: Set<string>;
}
interface Data {
  title: string;
  editable: boolean;
  boxed: boolean;
  rect?: RectProperties;
  circle?: CircleProperties;
  ellipse?: EllipseProperties;
  line?: LineProperties;
  text?: TextElement;
  image?: ImageElement;
}
interface ShapeControl {
  id: string;
  title: string;
  active: boolean;
  icon: string;
}

interface ShapeControls {
  rect: ShapeControl[];
  circle: ShapeControl[];
  ellipse: ShapeControl[];
  line: ShapeControl[];
  text: ShapeControl[];
  image: ShapeControl[];
}
@Component({
  selector: 'app-post-generate',
  templateUrl: './post-generate.component.html',
  styleUrls: ['./post-generate.component.scss'],
  animations: [
    trigger('itemAnim', [
      transition('void => *', [
        style({ opacity: 0, transform: 'scale(0.95)' }),
        animate('200ms', style({ opacity: 1, transform: 'scale(1)' })),
      ]),
      transition('* => void', [
        animate('200ms', style({ opacity: 0, transform: 'scale(0.95)' })),
      ]),
    ]),
  ],
})
export class PostGenerateComponent implements OnInit, OnDestroy {
  /** Shown instead of the editor when the post can't be loaded. */
  loadError: string | null = null;
  /** One request per option-list address, shared by every field that needs it. */
  private optionCache = new Map<string, Observable<any[] | null>>();
  /** One listener per dependent field; replaced each time the layers are rebuilt. */
  private dependencySubs = new Map<string, Subscription>();
  private subs = new Subscription();
  /** Listeners on the current post's form; replaced when another post loads. */
  private formSubs = new Subscription();
  /** Background address typed in the settings: the palette waits for a pause. */
  private background$ = new Subject<string>();
  /** Only the newest palette request may update the swatches. */
  private colorsRequest = 0;
  /** True when the form differs from what was loaded or last saved. */
  isDirty = false;
  /** True while a save is on its way, so repeat clicks and Ctrl+S are ignored. */
  saving = false;
  /** True while a delete is on its way; deleteError explains a failed one. */
  deleting = false;
  deleteError = '';
  /** Set when Save was pressed with missing fields, so every one is shown. */
  submitAttempted = false;
  private cleanSnapshot = '';
  /** Outline drawn over the selected layer on the poster. */
  selectionBox: { left: number; top: number; width: number; height: number } | null = null;
  private selectionFrame = 0;
  @ViewChild(SvgResponseDirective) private drawer?: SvgResponseDirective;
  @ViewChild('svgContainer') private svgContainer?: ElementRef<HTMLElement>;
  isExpanded: boolean = false;
  private _selectedElement: number | null = null;
  /** Open panel: -1 post settings, 0..n-1 a layer, n the layer list. */
  get selectedElement(): number | null {
    return this._selectedElement;
  }
  set selectedElement(value: number | null) {
    this._selectedElement = value;
    this.scheduleSelectionBox();
  }
  colorSet: string[] = [];
  activeControlIndex!: number;
  controlSet: ShapeControl[][] = [];
  categories$: Observable<PostCategory[]>;
  subcategories$: Observable<PostSubcategory[]>;
  controlValues: ShapeControls = {
    rect: [
      { id: 'border', title: 'Border', icon: 'fa-x-border', active: false },
      { id: 'fill', title: 'Fill', icon: 'fa-x-fill', active: false },
      {
        id: 'dimension',
        title: 'Dimension',
        icon: 'fa-x-dimension',
        active: false,
      },
      { id: 'opacity', title: 'Opacity', icon: 'fa-x-opacity', active: false },
      { id: 'rotate', title: 'Rotation', icon: 'fa-x-rotation', active: false },
      { id: 'origin', title: 'Origin', icon: 'fa-x-origin', active: false },
      {
        id: 'position',
        title: 'Position',
        icon: 'fa-x-position',
        active: false,
      },
      { id: 'control', title: 'Control', icon: 'fa-x-control', active: false },
    ],
    circle: [
      { id: 'border', title: 'Border', icon: 'fa-x-border', active: false },
      { id: 'fill', title: 'Fill', icon: 'fa-x-fill', active: false },
      {
        id: 'dimension',
        title: 'Dimension',
        icon: 'fa-x-dimension',
        active: false,
      },
      { id: 'opacity', title: 'Opacity', icon: 'fa-x-opacity', active: false },
      { id: 'origin', title: 'Origin', icon: 'fa-x-origin', active: false },
      {
        id: 'position',
        title: 'Position',
        icon: 'fa-x-position',
        active: false,
      },
      { id: 'control', title: 'Control', icon: 'fa-x-control', active: false },
    ],
    ellipse: [
      {
        id: 'position',
        title: 'Position',
        icon: 'fa-x-position',
        active: false,
      },
      {
        id: 'dimension',
        title: 'Dimension',
        icon: 'fa-x-dimension',
        active: false,
      },
      { id: 'fill', title: 'Fill', icon: 'fa-x-fill', active: false },
      { id: 'opacity', title: 'Opacity', icon: 'fa-x-opacity', active: false },
      { id: 'originX', title: 'Origin X', icon: 'fa-', active: false },
      { id: 'originY', title: 'Origin Y', icon: 'fa-', active: false },
      { id: 'rotate', title: 'Rotate', icon: 'fa-', active: false },
      { id: 'control', title: 'Control', icon: 'fa-x-control', active: false },
    ],
    line: [
      {
        id: 'position',
        title: 'Position',
        icon: 'fa-x-position',
        active: false,
      },
      {
        id: 'dimension',
        title: 'Dimension',
        icon: 'fa-x-dimension',
        active: false,
      },
      { id: 'fill', title: 'Fill', icon: 'fa-x-fill', active: false },
      { id: 'opacity', title: 'Opacity', icon: 'fa-x-opacity', active: false },
      { id: 'originX', title: 'Origin X', icon: 'fa-', active: false },
      { id: 'originY', title: 'Origin Y', icon: 'fa-', active: false },
      { id: 'rotate', title: 'Rotate', icon: 'fa-', active: false },
      { id: 'control', title: 'Control', icon: 'fa-x-control', active: false },
    ],
    text: [
      { id: 'tabText', title: 'Text', icon: 'fa-x-edit', active: true },
      { id: 'tabFont', title: 'Font & colour', icon: 'fa-font', active: false },
      { id: 'tabBox', title: 'Box & layout', icon: 'fa-x-dimension', active: false },
      { id: 'tabEffects', title: 'Effects', icon: 'fa-magic', active: false },
    ],
    image: [
      {
        id: 'position',
        title: 'Position',
        icon: 'fa-x-position',
        active: false,
      },
      { id: 'edit', title: 'Edit', icon: 'fa-x-edit', active: false },
      {
        id: 'dimension',
        title: 'Dimension',
        icon: 'fa-x-dimension',
        active: false,
      },
      { id: 'fill', title: 'Fill', icon: 'fa-x-fill', active: false },
      { id: 'opacity', title: 'Opacity', icon: 'fa-x-opacity', active: false },
      { id: 'origin', title: 'Origin', icon: 'fa-x-origin', active: false },
      { id: 'rotate', title: 'Rotate', icon: 'fa-x-rotation', active: false },
      { id: 'url', title: 'URL', icon: 'fa-link', active: false },
      { id: 'control', title: 'Control', icon: 'fa-x-control', active: false },
    ],
  };
  fontFamilies: { family: string; variables: string[]; names: string[] }[] = [];
  postDetailsForm: FormGroup | undefined = undefined;
  imgParam: any;
  postDetails: PostDetails = {
    id: null,
    deleted: false,
    download_counter: 0,
    h: 1024,
    w: 1024,
    title: 'image',
    info: '',
    info_show: true,
    published: false,
    track: false,
    backgroundurl:
      'https://images.unsplash.com/photo-1536663094815-aa7e99627504?q=80&w=1974&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D',
    data: [
      {
        title: 'Text 1',
        editable: true,
        boxed: true,
        text: {
          x: 706,
          y: 955,
          fs: 40,
          fw: 'normal',
          text: 'Sample Text',
          type: 'text',
          color: '#FFFFFF',
          fontStyle: {
            italic: false,
            underline: false,
          },
          rotate: 0,
          fontFamily: 'Noto Sans Gujarati',
          textShadow: {
            enable: false,
            color: '#FFFFFF',
            blur: 0,
            offsetX: 0,
            offsetY: 0,
          },
          backgroundColor: '#FFFFFF',
          textEffects: {
            enable: false,
            gradient: {
              enable: false,
              startColor: '#ffffff',
              endColor: '#000000',
              direction: 'horizontal',
            },
            outline: {
              enable: false,
              color: '#FFFFFF',
              width: 2,
              strokeDasharray: undefined,
              strokeLinejoin: '',
            },
            glow: {
              enable: false,
              color: '#ffffff',
              blur: 0,
            },
          },
          textAnchor: 'start',
          alignmentBaseline: 'middle',
          letterSpacing: 0,
          lineHeight: 1.5,
          textTransformation: 'none',
          opacity: 100,
          originX: 0,
          originY: 0,
          wordSpacing: 0,
          fontVariant: 'normal',
          direction: 'ltr',
          writingMode: 'horizontal-tb'
        },
      },
    ],
  };
  /** The delete confirmation is open. */
  deleteOpen = false;
  apiData: { [key: string]: any[] } = {};
  selectData: {
    [key: string]: {
      title: string;
      control: FormControl;
      api: string;
      dependency: string;
      lang: string;
    };
  } = {};
  positionShuffle: boolean = false;
  activeMap: { [rectIndex: number]: Set<string> } = {};

  // Whenever controlSet is loaded/updated:
  private buildActiveMap(): void {
    this.activeMap = this.controlSet.map(
      (controls) => new Set(controls.filter((c) => c.active).map((c) => c.id))
    );
  }
  constructor(
    private fb: FormBuilder,
    private colorService: ColorService,
    private route: ActivatedRoute,
    private fontService: FontService,
    private router: Router,
    private http: HttpClient,
    private toastService: ToastService,
    private postThumb: PostThumbService,
    private categoryService: CategoryService,
    private postService: NewPostDetailService,
    private titleService: Title,
    private statesService: StatesService,
    readonly i18n: I18n
  ) {
    this.subs.add(
      this.route.queryParams.subscribe((params) => {
        const img = params['img'];
        const previous = this.imgParam;
        this.imgParam = img;
        // Back or Forward to another post (for example after Save as copy):
        // show that post, not the one still on screen. Our own navigate after
        // a save carries the id already in the form, so it is skipped.
        if (this.postDetailsForm && img && img !== previous && img !== this.postDetailsForm.get('id')?.value) {
          this.switchToPost(img, previous);
        }
      })
    );
    this.fontFamilies = this.fontService.fontFamilies;
    this.subs.add(
      this.statesService.states().subscribe({
        next: (states) => {
          this.states = states;
          this.startInHomeState();
          this.onStateChange();
        },
        error: () => (this.statesFailed = true),
      })
    );
  }

  /** States a poster can be for, and the languages its text can use. */
  states: IndianState[] = [];
  statesFailed = false;
  languages: StateLanguage[] = [];
  /** Whose districts the lists show: the poster's state, or Gujarat for a poster for all states. */
  placesState = HOME_STATE;

  /** A new poster starts in Gujarat. The states may load before or after the form. */
  private startInHomeState(): void {
    const control = this.postDetailsForm?.get('state_id');
    const home = this.states.find((state) => state.code === HOME_STATE);
    if (!home || control?.value !== undefined && control?.value !== null) return;
    control?.setValue(home.id, { emitEvent: false });
    if (!this.isDirty) this.markClean();
  }

  private onStateChange(): void {
    const id = this.postDetailsForm?.get('state_id')?.value;
    const state = this.states.find((s) => s.id === id);
    if (state) this.languages = state.languages;
    else {
      // For all states: the languages every state in use has.
      const [first, ...others] = this.states.filter((s) => s.is_active);
      this.languages = (first?.languages || []).filter((lang) =>
        others.every((s) => s.languages.some((other) => other.code === lang.code))
      );
    }
    const before = this.placesState;
    this.placesState = state?.code || HOME_STATE;
    if (before === this.placesState) return;
    for (const key in this.selectData) {
      if (isDistrictList(this.selectData[key].api)) this.fetchDataFromAPI(this.selectData[key].api, key);
      else if (this.selectData[key].dependency !== 'none') this.apiData[key] = [];
    }
  }

  async getColors(image: string, colorCounts: number) {
    const request = ++this.colorsRequest;
    try {
      const colors = await this.colorService.getColors(sizedImageUrl(image, 'small'), colorCounts);
      // A slower, older request must not overwrite the palette of a newer image.
      if (request === this.colorsRequest) {
        this.colorSet = colors;
      }
    } catch (error) {
      console.error('Error updating colors:', error);
    }
  }
  getColorClass(isActive: boolean): string {
    if (isActive) {
      return '';
    } else {
      return 'shadow border border-light border-3';
    }
  }
  updateColor(event: any, control: any) {
    const value = (event.target as HTMLInputElement).value;
    control?.setValue(value);
  }
  /** A boxed text's width was dragged on the poster. */
  onBoxResize(e: { index: number; boxWidth: number; x: number }) {
    const text = (this.postDetailsForm?.get('data') as FormArray | null)?.at(e.index)?.get('text');
    text?.patchValue({ boxWidth: e.boxWidth, x: e.x });
  }
  updateValue(d: { data: Data; index: number }) {
    setTimeout(() => {
      this.refreshDirty();
      this.scheduleSelectionBox();
    });
    const value = this.postDetailsForm?.get('data') as FormArray | null;
    if (value) {
      const t = value.at(d.index) as FormControl | null;
      if (t) {
        const newData = d.data;
        if (newData.text) {
          if (newData.text.x) {
            t.get('text')
              ?.get('x')
              ?.patchValue(newData.text.x, { emitEvent: false });
          }
          if (newData.text.y) {
            t.get('text')
              ?.get('y')
              ?.patchValue(newData.text.y, { emitEvent: false });
          }
        }
        if (newData.image) {
          if (newData.image.x) {
            t.get('image')
              ?.get('x')
              ?.patchValue(newData.image.x, { emitEvent: false });
          }
          if (newData.image.y) {
            t.get('image')
              ?.get('y')
              ?.patchValue(newData.image.y, { emitEvent: false });
          }
        }
        if (newData.rect) {
          if (newData.rect.x) {
            t.get('rect')
              ?.get('x')
              ?.patchValue(newData.rect.x, { emitEvent: false });
          }
          if (newData.rect.y) {
            t.get('rect')
              ?.get('y')
              ?.patchValue(newData.rect.y, { emitEvent: false });
          }
        }
        if (newData.circle) {
          if (newData.circle.cx) {
            t.get('circle')
              ?.get('cx')
              ?.patchValue(newData.circle.cx, { emitEvent: false });
          }
          if (newData.circle.cy) {
            t.get('circle')
              ?.get('cy')
              ?.patchValue(newData.circle.cy, { emitEvent: false });
          }
        }
        if (newData.ellipse) {
          if (newData.ellipse.cx) {
            t.get('ellipse')
              ?.get('cx')
              ?.patchValue(newData.ellipse.cx, { emitEvent: false });
          }
          if (newData.ellipse.cy) {
            t.get('ellipse')
              ?.get('cy')
              ?.patchValue(newData.ellipse.cy, { emitEvent: false });
          }
        }
      } else {
        console.error(`Form control at index ${d.index} not found.`);
      }
    } else {
      console.error(`Form array 'data' not found.`);
    }
    this.postDetails.data = value?.value;
  }
  getSelected(d: { index: number }) {
    this.selectedElement = d.index;
  }
  getPostById(postId: any): void {
    this.postService.getPostById(postId).subscribe(
      (post) => {
        if (post) {
          // Map the fetched post to match the local PostDetails interface
          this.postDetails = {
            ...post,
            data: (post.data || []).map((item: any) => {
              // Ensure all required properties exist and have defaults
              return {
                ...item,
                rect: item.rect
                  ? {
                      originX: item.rect.originX ?? 0,
                      originY: item.rect.originY ?? 0,
                      ...item.rect,
                    }
                  : undefined,
                circle: item.circle
                  ? {
                      originX: item.circle.originX ?? 0,
                      originY: item.circle.originY ?? 0,
                      ...item.circle,
                    }
                  : undefined,
                ellipse: item.ellipse
                  ? {
                      originX: item.ellipse.originX ?? 0,
                      originY: item.ellipse.originY ?? 0,
                      ...item.ellipse,
                    }
                  : undefined,
                line: item.line
                  ? {
                      originX: item.line.originX ?? 0,
                      originY: item.line.originY ?? 0,
                      ...item.line,
                    }
                  : undefined,
                text: item.text
                  ? {
                      originX: item.text.originX ?? 0,
                      originY: item.text.originY ?? 0,
                      ...item.text,
                    }
                  : undefined,
                image: item.image
                  ? {
                      origin: item.image.origin ?? 'center',
                      ...item.image,
                    }
                  : undefined,
              };
            }),
          };
          this.initForm();
        } else {
          this.loadError = 'This post was not found. It may have been deleted.';
        }
      },
      (error) => {
        console.error('Error fetching post:', error);
        this.loadError = 'Could not load this post. Check your connection and try again.';
      }
    );
  }
  dataArray!: FormArray;
  initForm() {
    this.postDetailsForm = this.fb.group({
      id: [this.postDetails.id],
      deleted: [this.postDetails.deleted, Validators.required],
      h: [Number(this.postDetails.h), Validators.required],
      w: [Number(this.postDetails.w), Validators.required],
      title: [this.postDetails.title, Validators.required],
      backgroundurl: [this.postDetails.backgroundurl, Validators.required],
      // Shown for information only: downloads change it, saving never does.
      download_counter: [{ value: this.postDetails.download_counter ?? 0, disabled: true }],
      info: [this.postDetails.info || '', Validators.required],
      info_show: [this.postDetails.info_show || false],
      published: [this.postDetails.published || false],
      track: [this.postDetails.track || false],
      category_id: [this.postDetails.category?.id, Validators.required],
      subcategory_id: [
        { value: this.postDetails.subcategory?.id, disabled: !this.postDetails.category?.id },
        Validators.required
      ],
      // undefined until the states have loaded (new poster), '' for all states.
      state_id: [this.postDetails.id ? this.postDetails.state_id ?? '' : this.postDetails.state_id],
      data: this.fb.array([]),
      apiData: this.apiData,
    });
    const form = this.postDetailsForm;
    this.formSubs.unsubscribe();
    this.formSubs = new Subscription();
    this.formSubs.add(
      form.get('backgroundurl')!.valueChanges.subscribe((v) => {
        this.postDetails.backgroundurl = v;
        this.background$.next(v);
      })
    );
    this.formSubs.add(form.valueChanges.subscribe((v) => (this.postDetails = v)));
    this.formSubs.add(form.valueChanges.pipe(debounceTime(150)).subscribe(() => this.refreshDirty()));
    this.formSubs.add(form.get('title')!.valueChanges.subscribe((t) => this.setPageTitle(t)));
    this.setPageTitle(this.postDetails.title);
    this.startInHomeState();
    this.onStateChange();
    this.formSubs.add(form.get('state_id')!.valueChanges.subscribe(() => this.onStateChange()));
    this.formSubs.add(form.get('category_id')!.valueChanges.subscribe(() => this.onCategoryChange()));
    this.categories$ ??= this.categoryService.getCategories().pipe(shareReplay(1));
    if (this.postDetails.category?.id) {
      this.subcategories$ = this.categoryService.getSubcategories(
        this.postDetails.category?.id
      );
    }
    this.getColors(this.postDetails.backgroundurl, 10);
    this.dataArray = this.postDetailsForm.get('data') as FormArray;
    // rebuild() creates one form group per layer. Building them here as well
    // made every layer twice on each load.
    const items = this.postDetails.data || [];
    this.rebuild(items);
    this.selectedElement = items.length;
    // After the panels have set their defaults, this is the saved state.
    setTimeout(() => this.markClean());
  }

  onCategoryChange(): void {
    const categoryId = this.postDetailsForm.get('category_id').value;
    if (categoryId) {
      this.subcategories$ = this.categoryService.getSubcategories(categoryId);
      this.postDetailsForm.get('subcategory_id').setValue(null);
      this.postDetailsForm.get('subcategory_id').enable();
    } else {
      this.postDetailsForm.get('subcategory_id').disable();
    }
  }

  addData(t: string, value?: Data) {

    let d: FormGroup = this.fb.group({});
    switch (t) {
      case 'rect':
        d = this.createRectFormGroup(value || this.rectData);
        this.controlSet.push(this.controlValues.rect);
        break;
      case 'circle':
        d = this.createCircleFormGroup(value || this.circleData);
        this.controlSet.push(this.controlValues.circle);
        break;
      case 'ellipse':
        d = this.createEllipseFormGroup(value || this.ellipseData);
        this.controlSet.push(this.controlValues.ellipse);
        break;
      case 'line':
        d = this.createLineFormGroup(value || this.lineData);
        this.controlSet.push(this.controlValues.line);
        break;
      case 'text':
        d = this.createTextFormGroup(value || this.textData);
        this.controlSet.push(this.controlValues.text);
        break;
      case 'image':
        d = this.createImageFormGroup(value || this.imageData);
        this.controlSet.push(this.controlValues.image);
        break;
      default:
        console.error('Invalid type');
        break;
    }
    d && this.dataArray.push(d);
    this.postDetails = this.postDetailsForm?.value;
    this.selectedElement = this.dataArray.length;
  }
  removeData(index: number) {
    const d = this.dataArray.at(index);
    const cn = d.get('text')?.get('controlName')?.value;
    let canDelete: string[] = [];
    if (cn) {
      canDelete = this.checkDependency(cn, index);
    }
    if (!canDelete.length) {
      this.apiData[cn] && delete this.apiData[cn];
      this.dataArray.removeAt(index);
      this.postDetails = this.postDetailsForm?.value;
      this.positionShuffle = true;
      this.rebuild(this.postDetails.data);
      this.positionShuffle = false;
      this.toastService.show(
        this.i18n.t('"{title}" was removed.', { title: d.get('title')?.value }),
        { class: 'bg-success' }
      );
    } else {
      this.toastService.show(
        this.i18n.t('These layers use it: {layers}. Change them first.', { layers: canDelete.join(', ') }),
        {
          title: this.i18n.t('"{title}" cannot be removed.', { title: d.get('title')?.value }),
          class: 'bg-danger',
        }
      );
    }
    this.selectedElement = this.postDetails.data.length;
  }
  /**
   * Clone the data item at `index` and insert the duplicate before it.
   */
  duplicateData(index: number) {
    // 1) Get the source group and its plain value
    const srcGroup = this.dataArray.at(index) as FormGroup;
    const srcValue = srcGroup.getRawValue() as Data;

    // 2) Deep‐clone so we don't keep object references
    const clonedValue: Data = JSON.parse(JSON.stringify(srcValue));

    // 3) Build a new FormGroup for the clone, matching its type
    let newGroup: FormGroup;
    let newControls: ShapeControl[];
    if (clonedValue.rect) {
      newGroup = this.createRectFormGroup(clonedValue);
      newControls = this.controlValues.rect;
    } else if (clonedValue.circle) {
      newGroup = this.createCircleFormGroup(clonedValue);
      newControls = this.controlValues.circle;
    } else if (clonedValue.ellipse) {
      newGroup = this.createEllipseFormGroup(clonedValue);
      newControls = this.controlValues.ellipse;
    } else if (clonedValue.line) {
      newGroup = this.createLineFormGroup(clonedValue);
      newControls = this.controlValues.line;
    } else if (clonedValue.text) {
      newGroup = this.createTextFormGroup(clonedValue);
      newControls = this.controlValues.text;
    } else if (clonedValue.image) {
      newGroup = this.createImageFormGroup(clonedValue);
      newControls = this.controlValues.image;
    } else {
      console.error('duplicateData: unrecognized data type at index', index);
      return;
    }

    // 4) Insert both the form‐group and its control‐set before the original
    this.dataArray.insert(index, newGroup);
    this.controlSet.splice(index, 0, newControls);

    // 5) Trigger your rebuild logic
    this.postDetails = this.postDetailsForm!.value;
    this.positionShuffle = true;
    this.rebuild(this.postDetails.data);
    this.positionShuffle = false;

    // 6) Notify the user
    const title = newGroup.get('title')?.value || this.i18n.t('Layer');
    this.toastService.show(this.i18n.t('"{title}" was copied.', { title }), {
      class: 'bg-success',
    });
    this.selectedElement = this.postDetails.data.length;
  }

  private checkDependency(controlName: string, index: number): string[] {
    const hasDependency: string[] = [];
    this.dataArray.controls.some((control, i) => {
      if (i !== index) {
        const cn = control.get('text')?.get('dependency')?.value;

        if (cn === controlName) {
          hasDependency.push(control.get('title')?.value);
        }
        return cn === controlName;
      }
      return false;
    });

    return hasDependency;
  }

  rectData = {
    title: 'Rect',
    editable: false,
    boxed: true,
    rect: {
      x: 30,
      y: 30,
      width: 100,
      height: 100,
      fill: '#FFFFFF',
      opacity: 1,
      originX: 5,
      originY: 5,
      rotate: 0,
    },
  };
  createRectFormGroup(r: Data): FormGroup {
    return this.fb.group({
      title: [r.title || '', Validators.required],
      editable: [r.editable || false],
      boxed: [r.boxed || false],
      rect: this.fb.group({
        x: [r.rect?.x || 0, Validators.required],
        y: [r.rect?.y || 0, Validators.required],
        rx: [r.rect?.rx || 0, Validators.required],
        ry: [r.rect?.ry || 0, Validators.required],
        width: [r.rect?.width || 150, Validators.required],
        height: [r.rect?.height || 150, Validators.required],
        fill: [r.rect?.fill || '#000000', Validators.required],
        opacity: [r.rect?.opacity || '1', Validators.required],
        originX: [r.rect?.originX || 0, Validators.required],
        originY: [r.rect?.originY || 0, Validators.required],
        rotate: [r.rect?.rotate || 0, Validators.required],
        stroke: [r.rect?.stroke || '#000000', Validators.required],
        strokeWidth: [r.rect?.strokeWidth || 1, Validators.required],
        strokeAlignment: [
          r.rect?.strokeAlignment || 'center',
          Validators.required,
        ],
        fillOpacity: [r.rect?.fillOpacity || 1, Validators.required],
        strokeOpacity: [r.rect?.strokeOpacity || 1, Validators.required],
      }),
    });
  }

  circleData = {
    title: 'Circle 1',
    editable: false,
    boxed: true,
    circle: {
      cx: 50,
      cy: 50,
      r: 30,
      fill: '#FFFFFF',
      opacity: 1,
      originX: 0,
      originY: 0,
    },
  };

  createCircleFormGroup(c: Data): FormGroup {
    return this.fb.group({
      title: [c.title, Validators.required],
      editable: [c.editable],
      boxed: [c.boxed],
      circle: this.fb.group({
        cx: [c.circle?.cx, Validators.required],
        cy: [c.circle?.cy, Validators.required],
        r: [c.circle?.r, Validators.required],
        fill: [c.circle?.fill, Validators.required],
        fillOpacity: [c.circle?.fillOpacity || 1, Validators.required],
        opacity: [c.circle?.opacity, Validators.required],
        originX: [c.circle?.originX, Validators.required],
        originY: [c.circle?.originY, Validators.required],
        stroke: [c.circle?.stroke || '#FFF', Validators.required],
        strokeWidth: [c.circle?.strokeWidth || 0, Validators.required],
        strokeOpacity: [c.circle?.strokeOpacity || 1, Validators.required],
        strokeAlignment: [
          c.circle?.strokeAlignment || 'center',
          Validators.required,
        ],
      }),
    });
  }
  ellipseData = {
    title: 'Ellipse 1',
    editable: false,
    boxed: true,
    ellipse: {
      cx: 100,
      cy: 100,
      rx: 50,
      ry: 30,
      fill: 'green',
      opacity: 0.8,
      originX: 0,
      originY: 0,
      rotate: 0,
    },
  };
  createEllipseFormGroup(e: Data): FormGroup {
    return this.fb.group({
      title: [e.title || '', Validators.required],
      editable: [e.editable || false],
      boxed: [e.boxed || false],
      ellipse: this.fb.group({
        cx: [e.ellipse?.cx || 0, Validators.required],
        cy: [e.ellipse?.cy || 0, Validators.required],
        rx: [e.ellipse?.rx || 50, Validators.required], // Default rx to 50 if not provided
        ry: [e.ellipse?.ry || 50, Validators.required], // Default ry to 50 if not provided
        fill: [e.ellipse?.fill || '#000000', Validators.required],
        fillOpacity: [e.ellipse?.fillOpacity || 1, Validators.required], // Added fillOpacity with default 1
        opacity: [e.ellipse?.opacity || 1, Validators.required],
        originX: [e.ellipse?.originX || 0, Validators.required],
        originY: [e.ellipse?.originY || 0, Validators.required],
        rotate: [e.ellipse?.rotate || 0, Validators.required],
        stroke: [e.ellipse?.stroke || '#000000', Validators.required], // Added stroke with default '#000000'
        strokeWidth: [e.ellipse?.strokeWidth || 1, Validators.required], // Added strokeWidth with default 1
        strokeOpacity: [e.ellipse?.strokeOpacity || 1, Validators.required], // Added strokeOpacity with default 1
        strokeAlignment: [
          e.ellipse?.strokeAlignment || 'center',
          Validators.required,
        ], // Added strokeAlignment with default 'center'
      }),
    });
  }

  lineData = {
    title: 'Line 1',
    editable: false,
    boxed: true,
    line: {
      x1: 50,
      y1: 50,
      x2: 150,
      y2: 150,
      stroke: 'black',
      strokeWidth: 2,
      opacity: 1,
      originX: 0,
      originY: 0,
      rotate: 0,
    },
  };

  createLineFormGroup(l: Data): FormGroup {
    return this.fb.group({
      title: [l.title, Validators.required],
      editable: [l.editable],
      boxed: [l.boxed],
      line: this.fb.group({
        x1: [l.line?.x1, Validators.required],
        y1: [l.line?.y1, Validators.required],
        x2: [l.line?.x2, Validators.required],
        y2: [l.line?.y2, Validators.required],
        stroke: [l.line?.stroke, Validators.required],
        strokeWidth: [l.line?.strokeWidth, Validators.required],
        opacity: [l.line?.opacity, Validators.required],
        originX: [l.line?.originX, Validators.required],
        originY: [l.line?.originY, Validators.required],
        rotate: [l.line?.rotate, Validators.required],
      }),
    });
  }
  textData: {
    title: string;
    editable: boolean;
    boxed: boolean;
    text: TextElement;
  } = {
      title: 'Text 1',
      editable: true,
      boxed: true,
      text: {
        x: 100,
        y: 100,
        dx: 0,
        dy: 0,
        fs: 40,
        fw: 'normal',
        text: 'Sample Text',
        type: 'text',
        color: '#FFFFFF',
        fontStyle: {
          italic: false,
          underline: false,
        },
        rotate: 0,
        fontFamily: 'Noto Sans Gujarati',
        textShadow: {
          enable: false,
          color: '#FFFFFF',
          blur: 0,
          offsetX: 0,
          offsetY: 0,
        },
        backgroundColor: '#FFFFFF',
        textEffects: {
          enable: false,
          gradient: {
            enable: false,
            startColor: '#ffffff',
            endColor: '#000000',
            direction: 'horizontal',
          },
          outline: {
            enable: false,
            color: '#FFFFFF',
            width: 2,
            strokeDasharray: '',
            strokeLinejoin: 'miter',
            strokeLinecap: 'butt',
          },
          glow: {
            enable: false,
            color: '#ffffff',
            blur: 0,
          },
        },
        textAnchor: 'start',
        alignmentBaseline: 'middle',
        letterSpacing: 0,
        lineHeight: 1.5,
        textTransformation: 'none',
        opacity: 100,
        originX: 0,
        originY: 0,
        wordSpacing: 0,
        fontVariant: 'normal',
        direction: 'ltr',
        writingMode: 'horizontal-tb',
        textLength: 0,
        lengthAdjust: 'spacing',
        dominantBaseline: 'auto',
        baselineShift: '0',
        unicodeBidi: 'normal',
        kerning: 0,
        whiteSpace: 'normal',
        fillOpacity: 1,
        stroke: '#000000',
        strokeWidth: 0,
        strokeOpacity: 1,
        fontSizeAdjust: null, // 0 would mean zero-height text, not "off"
        fontStretch: 'normal',
        visibility: 'visible',
      },
    };
  createTextFormGroup(t: Data): FormGroup {
    const textForm = this.fb.group({
      title: [t.title, Validators.required],
      editable: [t.editable],
      boxed: [t.boxed],
      text: this.fb.group({
        x: [t.text?.x ?? this.textData.text.x, Validators.required],
        y: [t.text?.y ?? this.textData.text.y, Validators.required],
        dx: [t.text?.dx ?? this.textData.text.dx, Validators.required],
        dy: [t.text?.dy ?? this.textData.text.dy, Validators.required],
        fs: [t.text?.fs ?? this.textData.text.fs, Validators.required],
        fw: [t.text?.fw ?? this.textData.text.fw, Validators.required],
        type: [t.text?.type || 'text', Validators.required],
        text: [t.text?.text ?? this.textData.text.text, Validators.required],
        color: [t.text?.color ?? this.textData.text.color, Validators.required],
        fontStyle: this.fb.group({
          italic: [t.text?.fontStyle.italic ?? this.textData.text.fontStyle.italic, Validators.required],
          underline: [t.text?.fontStyle.underline ?? this.textData.text.fontStyle.underline, Validators.required],
        }),
        rotate: [t.text?.rotate ?? this.textData.text.rotate, Validators.required],
        fontFamily: [t.text?.fontFamily ?? this.textData.text.fontFamily, Validators.required],
        controlName: [t.text?.controlName || ''],

        textShadow: this.fb.group({
          enable: [t.text?.textShadow.enable ?? this.textData.text.textShadow.enable],
          color: [t.text?.textShadow.color ?? this.textData.text.textShadow.color],
          blur: [t.text?.textShadow.blur ?? this.textData.text.textShadow.blur],
          offsetX: [t.text?.textShadow.offsetX ?? this.textData.text.textShadow.offsetX],
          offsetY: [t.text?.textShadow.offsetY ?? this.textData.text.textShadow.offsetY],
        }),
        backgroundColor: [t.text?.backgroundColor ?? this.textData.text.backgroundColor, Validators.required],
        textEffects: this.fb.group({
          enable: [t.text?.textEffects?.enable ?? false],
          gradient: this.fb.group({
            enable: [t.text?.textEffects?.gradient?.enable ?? false],
            startColor: [
              t.text?.textEffects.gradient.startColor ?? this.textData.text.textEffects.gradient.startColor,
              Validators.required,
            ],
            endColor: [
              t.text?.textEffects.gradient.endColor ?? this.textData.text.textEffects.gradient.endColor,
              Validators.required,
            ],
            direction: [
              t.text?.textEffects.gradient.direction ?? this.textData.text.textEffects.gradient.direction,
              Validators.required,
            ],
          }),
          outline: this.fb.group({
            enable: [t.text?.textEffects?.outline?.enable ?? false],
            color: [t.text?.textEffects.outline.color ?? this.textData.text.textEffects.outline.color, Validators.required],
            width: [t.text?.textEffects.outline.width ?? this.textData.text.textEffects.outline.width, Validators.required],
          }),
          glow: this.fb.group({
            enable: [t.text?.textEffects?.glow?.enable ?? false],
            color: [t.text?.textEffects.glow.color ?? this.textData.text.textEffects.glow.color, Validators.required],
            blur: [t.text?.textEffects.glow.blur ?? this.textData.text.textEffects.glow.blur, Validators.required],
          }),
        }),
        textAnchor: [t.text?.textAnchor ?? this.textData.text.textAnchor],
        alignmentBaseline: [t.text?.alignmentBaseline ?? this.textData.text.alignmentBaseline],
        letterSpacing: [t.text?.letterSpacing ?? this.textData.text.letterSpacing, Validators.required],
        lineHeight: [t.text?.lineHeight ?? this.textData.text.lineHeight, Validators.required],
        textTransformation: [t.text?.textTransformation ?? this.textData.text.textTransformation, Validators.required],
        opacity: [t.text?.opacity ?? this.textData.text.opacity, Validators.required],
        originX: [t.text?.originX ?? this.textData.text.originX],
        originY: [t.text?.originY ?? this.textData.text.originY],
        ...textLayoutFormConfig(t.text),
        ...textBackgroundFormConfig(t.text),
        wordSpacing: [t.text?.wordSpacing ?? this.textData.text.wordSpacing, Validators.required],
        fontVariant: [t.text?.fontVariant ?? this.textData.text.fontVariant, Validators.required],
        direction: [t.text?.direction ?? this.textData.text.direction, Validators.required],
        writingMode: [
          t.text?.writingMode ?? this.textData.text.writingMode,
          Validators.required,
        ],
        textLength: [t.text?.textLength ?? this.textData.text.textLength, Validators.required],
        lengthAdjust: [t.text?.lengthAdjust ?? this.textData.text.lengthAdjust, Validators.required],
        dominantBaseline: [t.text?.dominantBaseline ?? this.textData.text.dominantBaseline, Validators.required],
        baselineShift: [t.text?.baselineShift ?? this.textData.text.baselineShift, Validators.required],
        unicodeBidi: [t.text?.unicodeBidi ?? this.textData.text.unicodeBidi, Validators.required],
        kerning: [t.text?.kerning ?? this.textData.text.kerning, Validators.required],
        whiteSpace: [t.text?.whiteSpace ?? this.textData.text.whiteSpace, Validators.required],
        fillOpacity: [t.text?.fillOpacity ?? this.textData.text.fillOpacity, Validators.required],
        stroke: [t.text?.stroke ?? this.textData.text.stroke, Validators.required],
        strokeWidth: [t.text?.strokeWidth ?? this.textData.text.strokeWidth, Validators.required],
        strokeOpacity: [t.text?.strokeOpacity ?? this.textData.text.strokeOpacity, Validators.required],
        fontSizeAdjust: [normalizeFontSizeAdjust(t.text?.fontSizeAdjust)],
        fontStretch: [t.text?.fontStretch ?? this.textData.text.fontStretch, Validators.required],
        visibility: [t.text?.visibility ?? this.textData.text.visibility, Validators.required],
      }),
    });
    const cn = t.text?.controlName ?? Math.random().toString(36).substring(7);
    const textFormGroup = textForm.get('text') as FormGroup;

    if (t.text?.type === 'select') {
      this.addSelectControls(textForm, textFormGroup, t, cn);
    }

    textForm
      .get('text.type')
      ?.valueChanges.pipe(distinctUntilChanged())
      .subscribe((type: any) => {
      if (type === 'select') {
        this.addSelectControls(textForm, textFormGroup, t, cn);
      } else {
        this.removeSelectControls(textFormGroup);
      }
    });

    return textForm;
  }
  private optionList$(address: string): Observable<any[] | null> {
    const apiUrl = placesUrl(address, this.placesState);
    let list$ = this.optionCache.get(apiUrl);
    if (!list$) {
      list$ = this.http
        .get<any>(currentApiUrl(apiUrl), {
          // Lists load behind the editor; don't cover the page with the loader.
          context: new HttpContext().set(SKIP_GLOBAL_LOADER, true),
        })
        .pipe(
          map((res) => res?.['data'] || res),
          catchError(() => {
            this.optionCache.delete(apiUrl); // try again next time
            return of(null);
          }),
          shareReplay(1)
        );
      this.optionCache.set(apiUrl, list$);
    }
    return list$;
  }
  fetchDataFromAPI(apiUrl: string, controlName: string): Promise<void> {
    return new Promise((resolve) => {
      this.optionList$(apiUrl)
        .pipe(take(1))
        .subscribe((data) => {
          if (data) {
            this.apiData[controlName] = data;
          }
          resolve();
        });
    });
  }
  async syncData(control: AbstractControl | null) {
    if (!(control instanceof FormGroup)) {
      console.error('Invalid form group');
      return;
    }

    const dependency = control.get('dependency')?.value;
    const cn = control.get('controlName')?.value;
    let api = control.get('api')?.value;

    if (cn && api) {
      api = api.endsWith('/') ? api : `${api}/`;
      if (dependency) {
        const m = this.selectData[dependency]?.control?.value;
        if (m) {
          api += m;
        }
      }
      await this.fetchDataFromAPI(api, cn);
    }
  }

  getControlByKey(key: string) {
    return this.selectData[key];
  }
  dependencyList(key: string): { title: string; value: string }[] {
    const result: { title: string; value: string }[] = [];
    for (const k in this.selectData) {
      if (k !== key) {
        result.push({ title: this.selectData[k].title, value: k });
      }
    }
    return result;
  }
  private addSelectControls(
    textForm: FormGroup,
    textFormGroup: FormGroup,
    t: Data,
    cn: string
  ) {
    this.selectData[cn] = {
      title: textForm.get('title')?.value || '',
      control: textFormGroup.get('text') as FormControl,
      api: t.text?.api as string,
      dependency: t.text?.dependency || 'none',
      lang: t.text?.lang || 'en',
    };
    if (!textFormGroup.contains('lang')) {
      textFormGroup.addControl(
        'lang',
        new FormControl(t.text?.lang, Validators.required)
      );
    }
    if (!textFormGroup.contains('controlName')) {
      textFormGroup.addControl(
        'controlName',
        new FormControl(t.text?.controlName || cn, Validators.required)
      );
    }
    if (!textFormGroup.contains('dependency')) {
      textFormGroup.addControl(
        'dependency',
        new FormControl(t.text?.dependency || 'none', Validators.required)
      );
    }
    if (!textFormGroup.contains('api')) {
      textFormGroup.addControl(
        'api',
        new FormControl(t.text?.api, Validators.required)
      );
    }
  }
  private removeSelectControls(textFormGroup: FormGroup) {
    if (textFormGroup.contains('lang')) {
      textFormGroup.removeControl('lang');
    }
    if (textFormGroup.contains('controlName')) {
      textFormGroup.removeControl('controlName');
    }
    if (textFormGroup.contains('dependency')) {
      textFormGroup.removeControl('dependency');
    }
    if (textFormGroup.contains('api')) {
      textFormGroup.removeControl('api');
    }
  }
  createSvgPropertiesFormGroup(svg: SvgProperties): FormGroup {
    return this.fb.group({
      fill: [svg.fill, Validators.required],
      stroke: [svg.stroke, Validators.required],
      strokeWidth: [svg.strokeWidth, Validators.required],
    });
  }
  imageData = {
    title: 'Image 1',
    editable: true,
    boxed: true,
    image: {
      r: 50,
      x: 100,
      y: 100,
      imageUrl: 'assets/images/svg/upload-img.svg',
      borderColor: '#000000',
      borderWidth: 2,
      shape: 'circle',
      origin: 'center',
      placeholder: 'Placeholder Text',
      svgProperties: {
        fill: '#ffffff',
        stroke: '#000000',
        strokeWidth: 2,
      },
      rotate: 0,
    },
  };
  createImageFormGroup(i: Data): FormGroup {
    return this.fb.group({
      title: [i.title, Validators.required],
      editable: [i.editable],
      boxed: [i.boxed],
      image: this.fb.group({
        r: [i.image?.r, Validators.required],
        x: [i.image?.x, Validators.required],
        y: [i.image?.y, Validators.required],
        imageUrl: [i.image?.imageUrl, Validators.required],
        borderColor: [i.image?.borderColor, Validators.required],
        borderWidth: [i.image?.borderWidth, Validators.required],
        shape: [i.image?.shape, Validators.required],
        origin: [i.image?.origin, Validators.required],
        placeholder: [i.image?.placeholder, Validators.required],
        svgProperties: this.createSvgPropertiesFormGroup(
          i.image?.svgProperties!
        ),
        rotate: [i.image?.rotate],
        controlName: [i.image?.controlName || ''],

      }),
    });
  }
  async drop(event: CdkDragDrop<any[]>) {
    moveItemInArray(
      this.postDetails.data,
      event.previousIndex,
      event.currentIndex
    );
    this.positionShuffle = true;
    await this.rebuild(this.postDetails.data);
    this.positionShuffle = false;
  }
  setActiveControl(rectIndex: number, controlIndex: number) {
    this.controlSet[rectIndex].forEach(
      (c, idx) => (c.active = idx === controlIndex)
    );
    this.buildActiveMap();
  }
  getActiveControl(rectIndex: number, controlId: string): boolean {
    return this.activeMap[rectIndex]?.has(controlId) ?? false;
  }

  toggleExpand(event: Event) {
    event.stopPropagation();
    this.isExpanded = !this.isExpanded;
  }
  scaleFactor = 1;
  // offsetX = 0;
  // offsetY = 0;

  // @HostListener('wheel', ['$event'])
  // onWheel(event: WheelEvent) {
  //   event.preventDefault();
  //   const delta = Math.sign(event.deltaY);
  //   const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  //   const mouseX = event.clientX - rect.left;
  //   const mouseY = event.clientY - rect.top;
  //   const scaleFactorChange = delta * 0.1;
  //   this.zoomAt(mouseX, mouseY, scaleFactorChange);
  // }

  onTouch(event: TouchEvent) {
    //   event.preventDefault();
    //   if (event.touches.length === 2) {
    //     const touch1 = event.touches[0];
    //     const touch2 = event.touches[1];
    //     const distance = Math.sqrt(
    //       Math.pow(touch2.clientX - touch1.clientX, 2) +
    //       Math.pow(touch2.clientY - touch1.clientY, 2)
    //     );
    //     if (distance > 10) {
    //       const centerX = (touch1.clientX + touch2.clientX) / 2;
    //       const centerY = (touch1.clientY + touch2.clientY) / 2;
    //       const scaleFactorChange = distance / 100;
    //       this.zoomAt(centerX, centerY, scaleFactorChange);
    //     }
    //   }
  }

  // zoomAt(x: number, y: number, scaleFactorChange: number) {
  //   const prevScaleFactor = this.scaleFactor;
  //   this.scaleFactor += scaleFactorChange;
  //   const deltaX = (x - this.offsetX) * (1 - this.scaleFactor / prevScaleFactor);
  //   const deltaY = (y - this.offsetY) * (1 - this.scaleFactor / prevScaleFactor);
  //   this.offsetX -= deltaX;
  //   this.offsetY -= deltaY;
  // }

  moveDown(index: number) {
    const data = this.postDetailsForm?.get('data')?.value;
    if (index > 0) {
      let temp = data[index - 1];
      data[index - 1] = data[index];
      data[index] = temp;
      this.selectedElement = index - 1;
    }
    this.positionShuffle = true;
    this.rebuild(data);
    this.positionShuffle = false;
    return false;
  }
  moveUp(index: number) {
    const data = this.postDetailsForm?.get('data')?.value;
    if (index < data.length - 1) {
      const temp = data[index];
      data[index] = data[index + 1];
      data[index + 1] = temp;
      this.selectedElement = index + 1;
    }
    this.positionShuffle = true;
    this.rebuild(data);
    this.positionShuffle = false;
    return false;
  }

  moveToBack(index: number) {
    const data = this.postDetailsForm?.get('data')?.value;
    if (index > 0) {
      const temp = data[index];
      data.splice(index, 1);
      data.unshift(temp);
      this.selectedElement = 0;
    }
    this.positionShuffle = true;
    this.rebuild(data);
    this.positionShuffle = false;
    return false;
  }
  moveToTop(index: number) {
    const data = this.postDetailsForm?.get('data')?.value;
    if (index < data.length - 1) {
      const temp = data[index];
      data.splice(index, 1);
      data.push(temp);
      this.selectedElement = data.length - 1;
    }
    this.positionShuffle = true;
    this.rebuild(data);
    this.positionShuffle = false;
    return false;
  }
  async rebuild(dataArray: Data[]) {
    this.dataArray.clear();
    this.controlSet = [];
    for (let i = 0; i < dataArray.length; i++) {
      const item = dataArray[i];
      item.rect && this.dataArray.push(this.createRectFormGroup(item));
      item.rect && this.controlSet.push(this.controlValues.rect);
      item.circle && this.dataArray.push(this.createCircleFormGroup(item));
      item.circle && this.controlSet.push(this.controlValues.circle);
      item.ellipse && this.dataArray.push(this.createEllipseFormGroup(item));
      item.ellipse && this.controlSet.push(this.controlValues.ellipse);
      item.line && this.dataArray.push(this.createLineFormGroup(item));
      item.line && this.controlSet.push(this.controlValues.line);
      item.text && this.dataArray.push(this.createTextFormGroup(item));
      item.text && this.controlSet.push(this.controlValues.text);
      item.image && this.dataArray.push(this.createImageFormGroup(item));
      item.image && this.controlSet.push(this.controlValues.image);
    }
    if (this.positionShuffle == false) {
      for (const key in this.selectData) {
        const data = this.selectData[key];
        if (data.dependency === 'none') {
          await this.loadData(key, data.api);
        } else {
          await this.setupDependency(key, data);
        }
      }
    }
  }
  findInvalidControls() {
    const invalidControls = [];
    if (this.postDetailsForm) {
      const controls = this.postDetailsForm.controls;
      for (const name in controls) {
        if (controls[name].invalid) {
          invalidControls.push(name);
        }
      }
    }
    return invalidControls;
  }
  private loadData(key: string, api: string) {
    if (!this.apiData[key]) {
      this.fetchDataFromAPI(api, key);
    }
  }
  private setupDependency(
    key: string,
    data: {
      title: string;
      control: FormControl;
      api: string;
      dependency: string;
    }
  ) {
    if (!data.api.endsWith('/')) {
      data.api += '/';
    }
    const dependencyKey = data.dependency;
    const dependencyControl = this.selectData[dependencyKey]?.control;
    if (!dependencyControl) {
      return;
    }

    const dependentApi = `${data.api}${dependencyControl.value}`;
    this.fetchDataFromAPI(dependentApi, key);
    // rebuild() runs on every reorder, add and delete: replace the old
    // listener instead of stacking another one.
    this.dependencySubs.get(key)?.unsubscribe();
    this.dependencySubs.set(
      key,
      dependencyControl.valueChanges.subscribe(async (value) => {
        await this.fetchDataFromAPI(`${data.api}${value}`, key);
        data.control.setValue(data.title, { emitEvent: true });
      })
    );
  }

  onSubmit(isCopy?: boolean) {
    if (this.saving) {
      return;
    }
    if (this.postDetailsForm?.valid) {
      const postData = this.postDetailsForm.value;
      postData.h = Number(postData.h);
      postData.w = Number(postData.w);
      delete postData.apiData;
      // Not known when the states did not load: the server then keeps what it has.
      if (postData.state_id === null || postData.state_id === undefined) delete postData.state_id;
      else postData.state_id ||= null;
      // The server keeps the count; never send the value loaded when the editor opened.
      delete postData.download_counter;
      postData.data = postData.data as JSON[];
      normalizePostTextData(postData);
      let addOrUpdate = isCopy == true || !this.postDetailsForm.get('id')?.value;
      postData.id = addOrUpdate ? '' : this.postDetailsForm.get('id')?.value;
      if (isCopy) {
        // A copy starts as a draft, with its own title, so it never goes live as a duplicate.
        postData.title = this.copyTitle(postData.title);
        postData.published = false;
      }
      this.saving = true;
      this.postService.updatePost(postData).pipe(finalize(() => (this.saving = false))).subscribe({
        next: (res) => {
          if (res.id) {
            const postId = res.id;
            this.postDetailsForm?.get('id')?.setValue(postId);
            this.postDetails.id = postId;
            if (isCopy) {
              this.postDetailsForm.patchValue({ title: postData.title, published: false });
              this.postDetailsForm.get('download_counter')?.setValue(res.download_counter ?? 0);
            }
            this.router.navigate([], {
              queryParams: { img: postId },
              queryParamsHandling: 'merge',
              // A brand-new post: Back should not return to the empty editor.
              replaceUrl: !this.imgParam,
            });
          }
          this.submitAttempted = false;
          this.markClean();
          this.toastService.show(
            isCopy ? 'Post copied' : 'Post saved',
            {
              class: 'bg-success text-light',
              delay: 3000,
            }
          );
          this.generateThumbnail()
            .then((blob) => {
              this.uploadThumbnail(this.postDetails.id, blob);
            })
            .catch((error) => {
              console.error('Thumbnail generation failed:', error);
              this.toastService.show('The preview picture could not be made.', {
                class: 'bg-warning text-dark',
                delay: 5000,
              });
            });
        },
        error: (err) => {
          console.error('Post operation failed:', err);
          // Say why when the server does (deleted post, signed out, not allowed...).
          const reason = err?.graphQLErrors?.[0]?.message;
          this.toastService.show(reason || (isCopy ? 'The post could not be copied.' : 'The post could not be saved.'), {
            class: 'bg-danger text-light',
            delay: 5000,
          });
        },
      });
    } else {
      this.showMissingFields();
    }
  }

  readonly placeName = placeName;

  private static readonly FIELD_LABELS: Record<string, string> = {
    title: 'Post name',
    info: 'Info',
    category_id: 'Category',
    subcategory_id: 'Subcategory',
    h: 'Height',
    w: 'Width',
    backgroundurl: 'Background URL',
  };

  /** True when a field should show its error: touched, or Save was pressed. */
  showError(name: string): boolean {
    const c = this.postDetailsForm?.get(name);
    return !!c && c.invalid && (c.touched || this.submitAttempted);
  }

  /** Save was pressed with missing fields: say which, and take the user to them. */
  private showMissingFields(): void {
    const form = this.postDetailsForm;
    if (!form) return;
    this.submitAttempted = true;
    form.markAllAsTouched();
    const names = this.findInvalidControls().filter((n) => n !== 'data');
    // The subcategory list stays locked until a category is chosen; both are needed.
    if (names.includes('category_id') && !names.includes('subcategory_id')) {
      names.push('subcategory_id');
    }
    const labels = names.map((n) => this.i18n.t(PostGenerateComponent.FIELD_LABELS[n] || n));
    const layerIndex = this.dataArray?.controls.findIndex((c) => c.invalid) ?? -1;

    let message: string;
    if (labels.length) {
      message = this.i18n.t('Cannot save yet. Fill in: {fields}.', { fields: labels.join(', ') });
    } else if (layerIndex >= 0) {
      const info = this.layerInfo((this.dataArray.at(layerIndex) as FormGroup).getRawValue());
      message = this.i18n.t('Cannot save yet. The layer "{layer}" has a missing value.', { layer: info.label });
    } else {
      message = 'Cannot save yet. Some details are missing.';
    }
    this.toastService.show(message, { class: 'bg-warning text-dark', delay: 6000 });

    // Take the user to the first problem.
    const settingsField = names.find((n) => n !== 'title');
    if (names.includes('title')) {
      this.focusField('title');
    } else if (settingsField) {
      this.openPostSettings();
      this.focusField(settingsField === 'category_id' ? 'category' : settingsField === 'subcategory_id' ? 'subcategory' : settingsField);
    } else if (layerIndex >= 0) {
      this.selectedElement = layerIndex;
      this.scheduleSelectionBox();
    }
  }

  private focusField(id: string): void {
    setTimeout(() => {
      const el = typeof document !== 'undefined' ? (document.getElementById(id) as HTMLElement | null) : null;
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el?.focus({ preventScroll: true });
    });
  }

  /** Load another post in place, asking first if there are unsaved changes. */
  private switchToPost(id: string, previous: string | undefined): void {
    if (this.isDirty && !confirm(this.i18n.t('You have unsaved changes. Leave without saving?'))) {
      // Stay: put the address back to the post on screen.
      this.imgParam = previous;
      this.router.navigate([], {
        queryParams: { img: this.postDetailsForm?.get('id')?.value || null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      }).then(() => this.setPageTitle(this.postDetailsForm?.get('title')?.value));
      return;
    }
    this.isDirty = false;
    this.submitAttempted = false;
    this.loadError = '';
    this.selectionBox = null;
    this.postDetailsForm = undefined;
    this.getPostById(id);
  }
  /** "Title (copy)", "Title (copy 2)", … */
  private copyTitle(title: string | null | undefined): string {
    const t = (title || 'Untitled post').trim();
    const m = t.match(/^(.*) \(copy(?: (\d+))?\)$/);
    if (!m) return `${t} (copy)`;
    return `${m[1]} (copy ${m[2] ? +m[2] + 1 : 2})`;
  }
  @ViewChild('svgElement') svgElement: ElementRef;
  private generateThumbnail(): Promise<Blob> {
    return new Promise(async (resolve, reject) => {
      try {
        if (!this.svgElement?.nativeElement) {
          throw new Error('SVG element not found');
        }

        const svgEl = this.svgElement.nativeElement;
        const fontFamilies = this.getFontStylesFromSVG(svgEl);
        await this.loadFonts(fontFamilies);
        // 1️⃣ Convert all <image> elements to data URIs
        await this.embedImagesAsDataURI(svgEl);

        // 2️⃣ Serialize the SVG to a string
        let svgString = new XMLSerializer().serializeToString(svgEl);
        svgString = svgString.replace(/xmlns="[^"]*"/g, '');
        svgString = svgString.replace(
          /<svg/,
          '<svg xmlns="http://www.w3.org/2000/svg"'
        );

        // 3️⃣ Create a data URL from the SVG string
        const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
          svgString
        )}`;

        // 4️⃣ Create a canvas and get its context
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Failed to get canvas context');
        }

        // 5️⃣ Set canvas dimensions
        const originalWidth = this.postDetails?.w || 1024;
        const originalHeight = this.postDetails?.h || 1024;
        const targetWidth = 612;
        const targetHeight = Math.round(
          (originalHeight / originalWidth) * targetWidth
        );
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        // 6️⃣ Create an Image from the SVG
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          try {
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

            // 7️⃣ Convert to JPEG with compression
            canvas.toBlob(
              (blob) => {
                if (!blob) {
                  return reject(new Error('Canvas conversion failed'));
                }
                if (blob.size > 100000) {
                  canvas.toBlob(
                    (compressedBlob) => resolve(compressedBlob || blob),
                    'image/jpeg',
                    0.7
                  );
                } else {
                  resolve(blob);
                }
              },
              'image/jpeg',
              0.9
            );
          } catch (error) {
            console.error('Error during canvas operations:', error);
            reject(error);
          }
        };

        img.onerror = (error) => {
          console.error('Image loading failed:', error);
          reject(new Error(`Image loading failed: ${error}`));
        };

        img.src = svgUrl;
      } catch (error) {
        console.error('Error in generateThumbnail:', error);
        reject(error);
      }
    });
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
    const svg = this.svgElement.nativeElement;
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
  /**
   * 🔹 **Convert all <image> elements inside an SVG to embedded data URIs**
   * This ensures images are loaded before being rendered to canvas.
   */
  private async embedImagesAsDataURI(svgEl: SVGElement): Promise<void> {
    const imageElements = Array.from(svgEl.querySelectorAll('image'));
    const loadImageAsBase64 = (img: SVGImageElement) => {
      return new Promise<void>((resolve) => {
        const href = img.getAttribute('href') || img.getAttribute('xlink:href');
        if (!href || href.startsWith('data:image')) {
          return resolve(); // Skip if it's already a data URI
        }

        const tempImg = new Image();
        tempImg.crossOrigin = 'anonymous';
        tempImg.src = href;

        tempImg.onload = () => {
          // Convert image to Base64 and set it inside the SVG
          const canvas = document.createElement('canvas');
          canvas.width = tempImg.width;
          canvas.height = tempImg.height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(tempImg, 0, 0);
          img.setAttribute('href', canvas.toDataURL('image/png'));
          resolve();
        };

        tempImg.onerror = () => {
          console.warn(`Image failed to load: ${href}`);
          resolve(); // Continue even if one image fails
        };
      });
    };

    // Process all <image> elements
    await Promise.all(imageElements.map(loadImageAsBase64));
  }

  private uploadThumbnail(postId: string, blob: Blob): void {
    const file = new File([blob], `${postId}.jpg`, {
      type: blob.type || 'image/jpeg',
    });

    this.postThumb.uploadPostThumbs(postId, [file]).subscribe({
      next: () => {
        this.toastService.show('Preview picture saved', {
          class: 'bg-success text-light',
          delay: 3000,
        });
      },
      error: (err) => {
        console.error('Thumbnail upload failed:', err);
        this.toastService.show('The preview picture could not be saved.', {
          class: 'bg-danger text-light',
          delay: 5000,
        });
      },
    });
  }


  /** Open the delete dialog with no leftover error from an earlier try. */
  askDelete(): void {
    this.deleteError = '';
    this.deleteOpen = true;
  }

  closeDelete(): void {
    if (!this.deleting) this.deleteOpen = false;
  }

  softDelete(): void {
    const id = this.postDetailsForm?.get('id')?.value;
    if (!id || this.deleting) return;
    this.deleting = true;
    this.deleteError = '';
    this.postService.softDeletePost(id)
      .pipe(finalize(() => (this.deleting = false)))
      .subscribe({
        next: () => {
          this.deleteOpen = false;
          this.markClean();
          this.toastService.show('Post deleted. You can restore it from Deleted posts.', {
            class: 'bg-success text-light',
            delay: 4000,
          });
          this.router.navigate(['/images/list']);
        },
        error: (error) => {
          console.error('Error during soft deletion:', error);
          const msg = String(error?.message || '');
          this.deleteError = /not authorized/i.test(msg)
            ? 'Only an administrator or owner can delete posts.'
            : /signed in|signed out|session/i.test(msg)
            ? 'Your session has ended. Sign in again, then try deleting.'
            : error?.networkError || /failed to fetch|network/i.test(msg)
            ? 'Could not reach the server. Check your connection and try again.'
            : 'The post could not be deleted. Try again.';
        },
      });
  }

  ngOnInit(): void {
    this.buildActiveMap();
    this.subs.add(
      this.background$
        .pipe(debounceTime(400), distinctUntilChanged())
        .subscribe((url) => this.getColors(url, 20))
    );
    // Load categories at the same time as the post, not after it.
    this.categories$ = this.categoryService.getCategories().pipe(shareReplay(1));
    this.subs.add(this.categories$.subscribe({ error: () => {} }));
    this.imgParam && this.getPostById(this.imgParam);
    !this.imgParam && this.initForm();
  }
  /** The form's values without the option lists, to spot unsaved changes. */
  private snapshot(): string {
    if (!this.postDetailsForm) {
      return '';
    }
    const { apiData, ...values } = this.postDetailsForm.getRawValue();
    return JSON.stringify(values);
  }
  markClean(): void {
    this.cleanSnapshot = this.snapshot();
    this.isDirty = false;
  }
  refreshDirty(): void {
    this.isDirty = !!this.postDetailsForm && this.snapshot() !== this.cleanSnapshot;
  }
  /** Used by the route: ask before leaving with unsaved changes. */
  canLeave(): boolean {
    return !this.isDirty || confirm(this.i18n.t('You have unsaved changes. Leave without saving?'));
  }
  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.isDirty) {
      event.preventDefault();
      event.returnValue = '';
    }
  }
  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.deleteOpen) {
      this.closeDelete();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key?.toLowerCase() === 's') {
      event.preventDefault();
      // Holding the keys repeats the event; one save per press is enough.
      if (!event.repeat) this.onSubmit();
    }
  }
  close(): void {
    this.router.navigate(['/images/list']);
  }
  openPostSettings(): void {
    this.selectedElement = -1;
  }
  private setPageTitle(title: string | null | undefined): void {
    this.titleService.setTitle(`${(title || this.i18n.t('Untitled post')).trim()} · ${this.i18n.t('Post editor')} | PostNew`);
  }
  @HostListener('window:resize')
  scheduleSelectionBox(): void {
    if (typeof requestAnimationFrame === 'undefined') {
      return;
    }
    cancelAnimationFrame(this.selectionFrame);
    this.selectionFrame = requestAnimationFrame(() => this.updateSelectionBox());
  }
  private updateSelectionBox(): void {
    const index = this.selectedElement;
    const element = index !== null && index >= 0 ? this.drawer?.layerElement(index) : null;
    const container = this.svgContainer?.nativeElement;
    if (!element || !container || !element.isConnected) {
      this.selectionBox = null;
      return;
    }
    const r = element.getBoundingClientRect();
    const c = container.getBoundingClientRect();
    if (!r.width && !r.height) {
      this.selectionBox = null;
      return;
    }
    const pad = 4;
    this.selectionBox = {
      left: r.left - c.left - pad,
      top: r.top - c.top - pad,
      width: r.width + pad * 2,
      height: r.height + pad * 2,
    };
  }
  /** Icon and a readable name for a layer row: what it shows, then its title. */
  layerInfo(item: Data): { icon: string; label: string; title: string } {
    const title = (item?.title || '').trim();
    if (item?.text) {
      let label = String(item.text.text ?? '');
      if (item.text.type === 'select' && item.text.controlName) {
        const option = (this.apiData[item.text.controlName] || []).find(
          (o: any) => String(o?.id) === label
        );
        if (option) {
          label = placeName(option, item.text.lang);
        }
      }
      label = label.replace(/\s+/g, ' ').trim();
      return { icon: 'fa-font', label: label || title || this.i18n.t('Text'), title: label && label !== title ? title : '' };
    }
    const kinds: [keyof Data, string, string][] = [
      ['image', 'fa-image', 'Photo'],
      ['rect', 'fa-square-o', 'Rectangle'],
      ['circle', 'fa-circle-o', 'Circle'],
      ['ellipse', 'fa-circle-o', 'Ellipse'],
      ['line', 'fa-minus', 'Line'],
    ];
    const kind = kinds.find(([key]) => item?.[key]);
    return { icon: kind ? kind[1] : 'fa-question', label: title || this.i18n.t(kind ? kind[2] : 'Layer'), title: '' };
  }
  ngOnDestroy(): void {
    if (typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.selectionFrame);
    }
    this.subs.unsubscribe();
    this.dependencySubs.forEach((sub) => sub.unsubscribe());
    this.dependencySubs.clear();
    this.formSubs.unsubscribe();
  }
  /** Keep layer rows in place while their values change. */
  trackByIndex(index: number): number {
    return index;
  }
  getFormGroup(item: AbstractControl): FormGroup {
    return item as FormGroup;
  }
  handleApiDataChange(updatedApiData: { [key: string]: any[] }) {
    this.apiData = { ...this.apiData, ...updatedApiData };
  }
}
