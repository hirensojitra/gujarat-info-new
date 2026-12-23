import { Directive, Input, OnChanges, Output, SimpleChanges, EventEmitter, ElementRef, Renderer2, OnInit, AfterViewInit, HostListener } from '@angular/core';
import { asyncScheduler, Subject, Subscription, takeUntil, throttleTime } from 'rxjs';
import { AspectRatios, CircleProperties, EllipseProperties, ImageElement, LineProperties, PostDetails, RectProperties, TextElement } from '../interfaces/image-element';
import { SvgRectService } from '../services/svg-rect.service';
import { SvgCircleService } from '../services/svg-circle.service';
import { SvgEllipseService } from '../services/svg-ellipse.service';
import { PlatformService } from '../services/platform.service';
import { SvgLineService } from '../services/svg-line.service';
import { sanitizeSvgTextAttributes } from '../helpers/svg-text-attributes.helper';
import { sizedImageUrl } from '../helpers/image-url.helper';
import { usesTextLayout } from '../helpers/text-layout.helper';
import { applyTextDecor, applyTextRotation, layoutTextInto, syncTextBackground } from '../helpers/text-render.helper';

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

@Directive({
  selector: '[svgDraw]'
})
export class SvgResponseDirective implements OnChanges, AfterViewInit {
  @Input('svgDraw') formGroupValue: any;
  private postDataSetSubject = new Subject<PostDetails>();
  private destroy$ = new Subject<void>();
  private postData!: PostDetails;
  @Input() set postDataSet(value: PostDetails) {
    this.postData = value;
    this.postDataSetSubject.next(value);
  }
  postDataSet$ = this.postDataSetSubject.asObservable();
  @Input() loadOnly: boolean = false;
  /**
   * Show a small copy of the background straight away, then swap in the
   * full image once it has downloaded. Off by default.
   */
  @Input() progressiveBackground: boolean = false;
  @Output() dataChanges = new EventEmitter<{ data: Data, index: number }>();
  @Output() getSelected = new EventEmitter<{ index: number }>();
  @Output() backgroundLoaded: EventEmitter<Event> = new EventEmitter();
  /** Emitted after each finished draw. */
  @Output() drawn = new EventEmitter<void>();
  /** Index of the layer selected in the editor; boxed text shows width handles. */
  @Input() selectedLayer: number | null = null;
  /** A boxed text's width was changed with the poster handles. */
  @Output() boxResize = new EventEmitter<{ index: number; boxWidth: number; x: number }>();

  formGroupValueChanges: Subject<any> = new Subject<any>();
  /** Poster nodes drawn for each layer, so one layer can be redrawn on its own. */
  private layerNodes: Node[][] = [];
  /** The draggable element of each layer (null when it has none). */
  private layerElements: any[] = [];
  /** What each layer looked like when it was last drawn. */
  private layerKeys: string[] = [];
  /** The draw in progress, and the newest value waiting for it to finish. */
  private drawing: Promise<void> | null = null;
  private nextValue: PostDetails | null = null;
  private eventListeners: (() => void)[] = [];
  private previousFormGroupValue: any;
  private newFormGroupValue: any;
  private subscription: Subscription;
  offsetX: number = 0;
  offsetY: number = 0;
  width: number = 0;
  height: number = 0;
  apiData: { [key: string]: any[] };
  /** Background box drawn behind each text, so it can follow the text while dragging. */
  private textBackgrounds = new WeakMap<Element, SVGRectElement>();
  /** Invisible click area covering each boxed text's whole box. */
  private textHitAreas = new WeakMap<Element, SVGRectElement>();
  private boxGuide: HTMLDivElement | null = null;
  private boxGuideIndex = -1;
  controlList: { [key: string]: { title: string, control: SVGElement, lang: string, text: string, api: string, dependency: string } } = {};
  constructor(
    private el: ElementRef<SVGSVGElement>,
    private renderer: Renderer2,
    private Rect: SvgRectService,
    private Circle: SvgCircleService,
    private Ellipse: SvgEllipseService,
    private Line: SvgLineService,
    private platformService: PlatformService
  ) {
    this.apiData = {};
    this.subscription = new Subscription();
  }
  async ngAfterViewInit(): Promise<void> {
    this.postDataSet$.pipe(
      // While typing or dragging a slider, draw at most every 100 ms
      // (the first and the last change are always drawn).
      throttleTime(100, asyncScheduler, { leading: true, trailing: true }),
      takeUntil(this.destroy$)
    ).subscribe((value: PostDetails) => {
      this.queueDraw(value);
    })
    if (this.loadOnly) {
      await this.queueDraw(this.postData);
      setTimeout(() => {
        const event = new Event('backgroundLoaded', {
          bubbles: true,
          cancelable: false,
          composed: true,
        });
      
        // Dispatch event directly from the element
        (this.el.nativeElement as SVGElement).dispatchEvent(event);
      
        // OR Emit via Angular's EventEmitter
        this.backgroundLoaded.emit(event);
      }, 100);
    }
  }
  /**
   * Draw one value at a time. Changes that arrive during a draw are merged:
   * only the newest is drawn next. Overlapping draws used to mix layers up.
   */
  private queueDraw(value: PostDetails): Promise<void> {
    this.nextValue = value;
    if (!this.drawing) {
      this.drawing = (async () => {
        while (this.nextValue) {
          const next = this.nextValue;
          this.nextValue = null;
          try {
            await this.drawSVG(next);
          } catch (error) {
            console.error('Drawing the poster failed:', error);
          }
        }
        this.drawing = null;
        this.drawn.emit();
        this.updateBoxGuide();
      })();
    }
    return this.drawing;
  }
  private async drawSVG(value: PostDetails) {
    const currentValue: Partial<PostDetails> = value;
    this.newFormGroupValue = currentValue;
    const previousValue: Partial<PostDetails> = this.previousFormGroupValue;
    const differences = this.findDifferences(previousValue, currentValue);
    const { id, deleted, h, w, title, backgroundurl, data, boxed, apiData } = differences;
    this.formGroupValueChanges.next(differences);
    if (apiData) {
      this.apiData = apiData.current;
      await this.updateElements(currentValue.data || [], true);
    }
    if (backgroundurl && backgroundurl['current']) {
      await this.updateBackGround(backgroundurl['current']);
    }

    if (w || h) {
      if (w) { this.width = w.current }
      if (h) { this.height = h.current }
      this.updateViewBox(Math.min(Math.max(this.width, 1024), 1920), Math.min(Math.max(this.height, 1024), 1920));
    }

    if (data) {
      await this.updateElements(data.current);
    }
    this.previousFormGroupValue = { ...this.newFormGroupValue };
    for (let key in this.controlList) {
      let data = this.controlList[key];
      this.renderer.setValue(data.control, data.title);
      if (data) {
        const a = this.apiData[key]
        for (let k in a) {
          let d = a[k]
          if (d.id == data.text) {
            this.renderer.setValue(data.control, data['lang'] == 'en' ? d['name'] : data['lang'] == 'gu' ? d['gu_name'] : d['name']);
            break;
          }
        }
      }
    }
  }
  async ngOnChanges(changes: SimpleChanges): Promise<void> {
    if (changes['selectedLayer']) {
      this.updateBoxGuide();
    }
    if (changes['formGroupValue']) {
      // const currentValue = changes['formGroupValue'].currentValue;
      // this.newFormGroupValue = currentValue;
      // const previousValue = this.previousFormGroupValue;
      // const differences = this.findDifferences(previousValue, currentValue);
      // const { id, deleted, h, w, title, backgroundurl, data, boxed, apiData } = differences;
      // this.formGroupValueChanges.next(differences);
      // if (!previousValue||apiData) {
      //   this.apiData = apiData.current;
      //   await this.updateElements(currentValue.data || []);
      // }
      // if (!previousValue ||backgroundurl && backgroundurl['current']) {
      //   await this.updateBackGround(backgroundurl['current']);
      // }

      // if (w || h) {
      //   const width = w.current || previousValue['w'];
      //   const height = h.current || previousValue['h'];
      //   this.height = height;
      //   this.width = width;
      //   w && h && this.updateViewBox(Math.min(Math.max(width, 1024), 1920), Math.min(Math.max(height, 1024), 1920));
      // }

      // if (data) {
      //   console.log(data.differences)
      //   console.log(data.previous)
      //   console.log(data.current)
      //   await this.updateElements(data.current);
      // }
      // this.previousFormGroupValue = { ...this.newFormGroupValue };
      // for (let key in this.controlList) {
      //   let data = this.controlList[key];
      //   this.renderer.setValue(data.control, data.title);
      //   if (data) {
      //     const a = this.apiData[key]
      //     for (let k in a) {
      //       let d = a[k]
      //       if (d.id == data.text) {
      //         this.renderer.setValue(data.control, data['lang'] == 'en' ? d['name'] : data['lang'] == 'gu' ? d['gu_name'] : d['name']);
      //         break;
      //       }
      //     }
      //   }
      // }
    }
  }

  private findDifferences(previousValue: Partial<PostDetails>, currentValue: Partial<PostDetails>): any {
    const changes: any = {};
    for (const key in currentValue) {
      if (currentValue.hasOwnProperty(key)) {
        const keyTyped = key as keyof PostDetails;
        const currentVal = currentValue[keyTyped];
        if (previousValue) {
          const previousVal = previousValue[keyTyped];
          if (previousVal !== currentVal) {
            changes[keyTyped] = {
              previous: previousValue?.[keyTyped],
              current: currentValue[keyTyped]
            };
          }
        } else {
          changes[keyTyped] = {
            previous: previousValue?.[keyTyped],
            current: currentValue[keyTyped]
          };
        }
      }
    }

    return changes;
  }

  async updateBackGround(backgroundurl: string) {
    if (backgroundurl) {
      const svg = this.el.nativeElement;
      const progressive = this.progressiveBackground && !this.loadOnly;
      const background = progressive
        ? sizedImageUrl(backgroundurl, 'large')
        : this.loadOnly
          ? await this.getImageDataUrl(backgroundurl + '?quality=10')
          : await this.getImageDataUrl(backgroundurl);
      const b = this.renderer.createElement('image', 'http://www.w3.org/2000/svg');
      this.renderer.setAttribute(b, 'x', '0');
      this.renderer.setAttribute(b, 'data-type', 'background-img');
      this.renderer.setAttribute(b, 'y', '0');
      this.renderer.setAttribute(b, 'width', '100%'); // Set width to 100%
      this.renderer.setAttribute(b, 'height', '100%'); // Set height to 100%
      this.renderer.setAttribute(b, 'preserveAspectRatio', 'xMidYMid slice'); // Use slice to cover and maintain aspect ratio
      this.renderer.setAttribute(b, 'href', background);
      this.renderer.listen(b, 'click', (event) => {
        this.getSelected.emit({ index: -1 });
      });
      const firstChild = svg.firstChild;
      if (firstChild) {
        svg.insertBefore(b, firstChild);
        firstChild.nodeName === 'image' && firstChild.remove();
      } else {
        svg.appendChild(b);
      }
      if (progressive) {
        this.getImageDataUrl(backgroundurl)
          .then((full) => full && b.isConnected && this.renderer.setAttribute(b, 'href', full))
          .catch(() => b.isConnected && this.renderer.setAttribute(b, 'href', backgroundurl));
      }
    }
  }

  async getImageDataUrl(imageUrl: string): Promise<string> {
    if (this.platformService.isBrowser()) {
      try {
        // Fetch the image in the browser
        const response = await fetch(imageUrl);
        const blob = await response.blob();

        // Convert the blob to a data URL using FileReader
        const convertedImageUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        return convertedImageUrl;
      } catch (error) {
        console.error('Error fetching or converting image:', error);
        throw error;
      }
    } else {
      // SSR fallback logic
      console.warn('Image fetching and conversion are not available on the server. Returning fallback value.');
      return ''; // Return an empty string or an appropriate fallback value for SSR
    }
  }


  updateViewBox(x: number, y: number) {
    if (this.el.nativeElement) {
      const svg = this.el.nativeElement;
      const viewBoxValue = `0 0 ${x} ${y}`;
      svg.setAttribute('viewBox', viewBoxValue);
    }
  }

  /**
   * Draw the layers. When the number of layers is unchanged, only layers whose
   * values changed are redrawn, in place; otherwise everything is redrawn.
   */
  private async updateElements(data: Data[], redrawAll = false): Promise<void> {
    const svg = this.el.nativeElement;
    const keys = data.map((d) => JSON.stringify(d));
    const canPatch =
      !redrawAll &&
      !this.loadOnly &&
      this.layerKeys.length === data.length &&
      this.layerNodes.length === data.length;

    if (canPatch) {
      let changed = false;
      for (let i = 0; i < data.length; i++) {
        if (keys[i] === this.layerKeys[i]) {
          continue;
        }
        changed = true;
        // Draw the new version first and only then remove the old one, so the
        // layer never disappears while a font loads.
        const { element, nodes } = await this.drawLayer(data[i], i);
        this.layerNodes[i].forEach((node) => node.parentNode?.removeChild(node));
        // Put the new nodes back in the layer's place, before the next layer.
        const anchor =
          this.layerNodes.slice(i + 1).flat().find((node) => node.parentNode === svg) || null;
        nodes.forEach((node) => svg.insertBefore(node, anchor));
        this.layerNodes[i] = nodes;
        this.layerElements[i] = element;
        this.layerKeys[i] = keys[i];
      }
      if (changed) {
        this.removeEventListeners();
        this.addDraggableBehavior(this.layerElements);
      }
      return;
    }

    const children = svg.childNodes;
    for (let i = children.length - 1; i >= 0; i--) {
      const child = children[i] as HTMLElement;
      const dataType = child.getAttribute('data-type');
      if (dataType !== "background-img") {
        svg.removeChild(child);
      }
    }
    this.layerNodes = [];
    this.layerElements = [];
    this.layerKeys = keys;
    for (const [i, d] of data.entries()) {
      const { element, nodes } = await this.drawLayer(d, i);
      this.layerNodes.push(nodes);
      this.layerElements.push(element);
    }
    this.removeEventListeners();
    !this.loadOnly && this.addDraggableBehavior(this.layerElements);
  }

  /** The drawn element of a layer, for outlining the selected one. */
  layerElement(index: number): Element | null {
    return this.layerElements[index] || null;
  }

  /** Draw one layer at the end of the poster; returns the nodes it added. */
  private async drawLayer(d: Data, i: number): Promise<{ element: any; nodes: Node[] }> {
    const svg = this.el.nativeElement;
    const start = svg.childNodes.length;
    let element: any = null;
    if (d.rect) element = this.createRect(d, i) || element;
    if (d.circle) element = this.createCircle(d, i) || element;
    if (d.ellipse) element = this.createEllipse(d, i) || element;
    if (d.line) element = this.createLine(d, i) || element;
    if (d.image) element = this.createImage(d, i) || element;
    if (d.text) element = (await this.createText(d, i)) || element;
    return { element, nodes: Array.from(svg.childNodes).slice(start) };
  }
  createRect(d: Data, i: number) {
    if (this.el.nativeElement && d.rect) {
      const svg = this.el.nativeElement;
      const rect = this.Rect.createRect(d.rect)
      this.renderer.appendChild(svg, rect);
      return rect;
    }
    return null;
  }
  createCircle(d: Data, i: number) {
    if (this.el.nativeElement && d.circle) {
      const svg = this.el.nativeElement;
      const c = this.Circle.createCircle(d.circle)
      this.renderer.appendChild(svg, c);
      return c;
    }
    return null;
  }
  createEllipse(d: Data, i: number) {
    if (this.el.nativeElement && d.ellipse) {
      const svg = this.el.nativeElement;
      const c = this.Ellipse.createEllipse(d.ellipse)
      this.renderer.appendChild(svg, c);
      return c;
    }
    return null;
  }
  createLine(d: Data, i: number) {
    if (this.el.nativeElement && d.line) {
      const svg = this.el.nativeElement;
      const l = this.Line.createLine(d.line)
      this.renderer.appendChild(svg, l);
      return l;
    }
    return null;
  }
  createImage(d: Data, i: number) {
    if (this.el.nativeElement && d.image) {
      const svg = this.el.nativeElement as SVGSVGElement | null;
      const { x, y, r, imageUrl, borderColor, borderWidth, shape, origin, placeholder, svgProperties, rotate } = d.image;
      let element: any; // Initialize as null
      const newWH = this.calculateWH(d.image);
      const w = newWH.w;
      const h = newWH.h;
      switch (shape) {
        case 'circle':
          element = this.renderer.createElement('circle', 'http://www.w3.org/2000/svg');
          this.renderer.setAttribute(element, 'cx', String(x));
          this.renderer.setAttribute(element, 'cy', String(y));
          this.renderer.setAttribute(element, 'r', String(r));
          this.renderer.setAttribute(element, 'fill', '#FFF');
          this.renderer.setAttribute(element, 'data-type', 'circle');
          break;
        case 'ellipse':
          element = this.renderer.createElement('ellipse', 'http://www.w3.org/2000/svg');
          this.renderer.setAttribute(element, 'cx', String(x));
          this.renderer.setAttribute(element, 'cy', String(y));
          this.renderer.setAttribute(element, 'rx', String(r));
          this.renderer.setAttribute(element, 'ry', String(r));
          this.renderer.setAttribute(element, 'data-type', 'ellipse');
          break;
        case 'rect_3_2':
        case 'rect':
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
          element = this.renderer.createElement('rect', 'http://www.w3.org/2000/svg');
          this.renderer.setAttribute(element, 'x', String(x)); // X coordinate
          this.renderer.setAttribute(element, 'y', String(y)); // Y coordinate
          this.renderer.setAttribute(element, 'width', String(w)); // Width
          this.renderer.setAttribute(element, 'height', String(h)); // Height
          this.renderer.setAttribute(element, 'data-type', 'rect');
          break;
        default:
          console.error('Invalid shape');
          return null;
      }

      if (element !== null) {
        // Set common attributes for all shapes
        const id = Math.random().toString(36).substring(7);
        this.renderer.setAttribute(element, 'fill', 'url(#' + id + ')');
        this.renderer.setStyle(element, 'cursor', 'grab');
        this.renderer.setStyle(element, 'filter', 'url(#shadow)');
        const imagePattern = this.renderer.createElement('pattern', 'http://www.w3.org/2000/svg');
        this.renderer.setAttribute(imagePattern, 'id', id);
        this.renderer.setAttribute(imagePattern, 'x', '0');
        this.renderer.setAttribute(imagePattern, 'y', '0');
        this.renderer.setAttribute(imagePattern, 'height', '100%');
        this.renderer.setAttribute(imagePattern, 'width', '100%');
        this.renderer.setAttribute(imagePattern, 'viewBox', '0 0 ' + String(w) + ' ' + String(h));


        const image = this.renderer.createElement('image', 'http://www.w3.org/2000/svg');
        this.renderer.setAttribute(image, 'x', '0');
        this.renderer.setAttribute(image, 'y', '0');
        this.renderer.setAttribute(image, 'width', String(w));
        this.renderer.setAttribute(image, 'height', String(h));
        this.renderer.setAttribute(image, 'href', imageUrl);

        const extraRect = this.renderer.createElement('rect', 'http://www.w3.org/2000/svg');
        this.renderer.setAttribute(extraRect, 'x', '0'); // X coordinate
        this.renderer.setAttribute(extraRect, 'y', '0'); // Y coordinate
        this.renderer.setAttribute(extraRect, 'width', String(w)); // Width
        this.renderer.setAttribute(extraRect, 'height', String(h)); // Height
        this.renderer.setAttribute(extraRect, 'fill', '#FFFFFF');

        d.editable && this.renderer.appendChild(imagePattern, extraRect);
        this.renderer.appendChild(imagePattern, image);
        this.renderer.appendChild(svg, imagePattern);

        // Apply border if needed
        if (borderWidth && borderColor) {
          this.renderer.setAttribute(element, 'stroke', borderColor);
          this.renderer.setAttribute(element, 'stroke-width', String(borderWidth));
        }

        // Apply SVG properties if provided
        // if (svgProperties) {
        //   Object.keys(svgProperties).forEach(key => {
        //     const propertyKey = key as keyof SvgProperties;
        //     let attributeValue = svgProperties[propertyKey];
        //     if (propertyKey == 'fill') {
        //       attributeValue = (attributeValue == 'none' || !attributeValue) ? `url(#${id})` : attributeValue;
        //     }
        //     !(propertyKey == 'stroke') && this.renderer.setAttribute(element!, propertyKey, String(attributeValue));

        //   });
        // }
        this.renderer.appendChild(svg, element);
        if (rotate || (x !== undefined && y !== undefined)) {
          const bbox = element.getBBox();
          const width = bbox.width;
          const height = bbox.height;
          const transformValue = `rotate(${rotate || 0} ${x + width / 2} ${y + height / 2})`;
          this.renderer.setAttribute(element, 'transform', transformValue);
        }
        return element as any;
      }
    }
    return null;
  }
  async createText(d: Data, i: number) {
    if (this.el.nativeElement && d.text) {
      const svg = this.el.nativeElement;
      const t = this.renderer.createElement('text', 'http://www.w3.org/2000/svg');
      const { x, y, fs, fw, text, type, controlName, api, lang, dependency, color, fontStyle, rotate, fontFamily, textShadow, backgroundColor, textEffects, textAnchor, alignmentBaseline, letterSpacing, lineHeight, textTransformation, originX, originY, opacity, wordSpacing, fontVariant, direction, writingMode, dx, dy, textLength, lengthAdjust, dominantBaseline, baselineShift, unicodeBidi, kerning, whiteSpace, fillOpacity, stroke, strokeWidth, strokeOpacity, fontSizeAdjust, fontStretch, visibility } = d.text;
      let textAttributes: Record<string, string> = {
        'data-type': 'text',
        'x': x.toString(),
        'y': y.toString(),
        'dx': dx ? dx.toString() : '0',
        'dy': dy ? dy.toString() : '0',
        'font-size': fs.toString()+'px',
        'fill': color || '#000000',
        'text-anchor': textAnchor || 'start',
        // 'alignment-baseline': alignmentBaseline || 'middle',
        'dominant-baseline': dominantBaseline || 'auto',
        'font-family': fontFamily ? fontFamily + ", sans-serif" : "Hind Vadodara, sans-serif",
        'font-weight': fw || '400',
        'text-decoration': fontStyle.underline ? 'underline' : 'none',
        'font-style': fontStyle.italic ? 'italic' : 'normal',
        'opacity': opacity ? opacity.toString() : '1',
        'font-variant': fontVariant || 'normal',
        'direction': direction || 'ltr',
        'writing-mode': writingMode || 'horizontal-tb',
        'textLength': textLength ? textLength.toString() : '',
        'lengthAdjust': lengthAdjust || 'spacing',
        'baseline-shift': baselineShift || '0',
        'unicode-bidi': unicodeBidi || 'normal',
        'kerning': kerning ? kerning.toString() : '0',
        'white-space': whiteSpace || 'normal',
        'fill-opacity': fillOpacity ? fillOpacity.toString() : '1',
        'stroke': stroke || 'none',
        'stroke-width': strokeWidth ? strokeWidth.toString() : '0',
        'stroke-opacity': strokeOpacity ? strokeOpacity.toString() : '1',
        'font-size-adjust': fontSizeAdjust ? fontSizeAdjust.toString() : '',
        'font-stretch': fontStretch || 'normal',
        'visibility': visibility || 'visible',
        'paint-order': 'stroke fill',
        'stroke-linejoin': 'round',
      };

      // Apply text shadow if available


      // Apply background color if available
      if (d.text.backgroundColor) {
        textAttributes['background-color'] = backgroundColor;
      }
      if (textEffects) {

      }

      // Apply other text styles
      // Note: 'white-space' is NOT a valid SVG presentation attribute — omit it to avoid
      // iOS Safari/WebKit silently dropping the whole style block on a <text> element.
      let textStyles: Record<string, string> = {
        '-webkit-user-select': 'none',
        'letter-spacing': letterSpacing ? `${letterSpacing}px` : '0',
        'word-spacing': wordSpacing ? `${wordSpacing}px` : '0',
        'line-height': d.text.lineHeight ? `${d.text.lineHeight}` : '1.5',
        'text-transform': textTransformation || 'none',
      };
      if (d.text.textShadow.enable) {
        textAttributes['filter'] = `drop-shadow(${textShadow.offsetX}px ${textShadow.offsetY}px ${textShadow.blur}px ${textShadow.color})` || 'none'
      }
      textAttributes = sanitizeSvgTextAttributes(textAttributes);
      Object.entries(textAttributes).forEach(([key, value]) => {
        // 1) Skip null / undefined / empty-string values
        if (value === null || value === undefined || value === '') return;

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
          if (Number.isNaN(num) || num === 0) return; // <-- prevents Unexpected end of attribute
          value = String(num);
        }

        // 4) Apply
        try {
          this.renderer.setAttribute(t, key, String(value));
        } catch (err) {
          console.warn(`Skipping invalid SVG attribute: ${key}=${value}`, err);
        }
      });
      Object.entries(textStyles).forEach(([key, value]) => this.renderer.setStyle(t, key, value));

      // Text with a box (single line / limited lines / paragraph)
      if (usesTextLayout(d.text) && this.platformService.isBrowser()) {
        await this.drawLaidOutText(t, d);
        return t;
      }

      // Add text content if available
      if (text) {
        const lines = this.textFormat(text);
        if (lines.length === 1) {
          // If there's only one line of text, create a single tspan element
          const textElement = this.renderer.createText(text)
          if (controlName && lang && type && type == "select") {
            this.controlList[controlName] = { title: d.title, control: textElement, lang: lang, text: text, api: api || '', dependency: dependency || '' }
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
                  const lineWidth = this.getTextWidth(line, fs, fontFamily);
                  return lineWidth > maxWidth ? lineWidth : maxWidth;
                }, 0);
                break;
              // For start alignment, dxOffset remains 0
            }
          }

          // Iterate over each line of text
          lines.forEach((line, index) => {
            // Create a tspan element for each line
            const tspanElement = this.renderer.createElement('tspan', 'http://www.w3.org/2000/svg');

            // Set text content
            this.renderer.appendChild(tspanElement, this.renderer.createText(line.trim()));

            // Apply dy offset
            if (index > 0 || (index === 0 && line.trim() === '')) {
              this.renderer.setAttribute(tspanElement, 'dy', `${dyOffset}px`);
            }
            this.renderer.setAttribute(tspanElement, 'x', x.toString());
            // Apply dx offset based on text-anchor
            switch (textAnchor) {
              case 'middle':
                // For middle alignment, set dx to half of the total width
                this.renderer.setAttribute(tspanElement, 'dx', `-${dxOffset}px`);
                break;
              case 'end':
                // For end alignment, set dx to the total width
                this.renderer.setAttribute(tspanElement, 'dx', `-${dxOffset}px`);
                break;
              // For start alignment, dx remains 0
            }

            // Append tspan to text element
            this.renderer.appendChild(t, tspanElement);
          });
        }
      }


      this.renderer.appendChild(svg, t);
      if (rotate || (originX !== undefined && originY !== undefined)) {
        // Compute Geometry-based Pivot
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
          } else { // Center (0 or default)
             if (textAnchor === 'middle') cx = x;
             else if (textAnchor === 'end') cx = x - maxW / 2;
             else cx = x + maxW / 2;
          }
          cy = y - (fs * 0.35); // Visual center of text glyphs
        }
        const transformValue = `rotate(${rotate || 0} ${cx} ${cy})`;
        this.renderer.setAttribute(t, 'transform', transformValue);
      }
      this.applyTextDecor(t, d.text);
      // Append the text element to the SVG
      return t;
    }
    return null;
  }
  /** Draw a text layer that has a box: wrap, limit lines, shrink and cut it to fit. */
  private async drawLaidOutText(t: any, d: Data): Promise<void> {
    const svg = this.el.nativeElement;
    const s: any = d.text;
    await layoutTextInto(svg, t, s, this.displayText(d));
    this.applyTextRotation(t, s);
    this.applyTextDecor(t, s);
    if (!this.loadOnly) {
      // An invisible box behind the text, so the whole box can be clicked and dragged.
      const hit = this.renderer.createElement('rect', 'http://www.w3.org/2000/svg');
      this.renderer.setAttribute(hit, 'data-role', 'text-hit');
      this.renderer.setAttribute(hit, 'fill', 'transparent');
      this.renderer.setAttribute(hit, 'pointer-events', 'all');
      svg.insertBefore(hit, t);
      this.textHitAreas.set(t, hit);
      this.syncTextHitArea(t, s);
    }
  }

  /** Fit a boxed text's click area to its box: full box width, text height. */
  private syncTextHitArea(t: any, s: any): void {
    const hit = this.textHitAreas.get(t);
    if (!hit) return;
    let b: DOMRect;
    try {
      b = t.getBBox();
    } catch {
      return;
    }
    const w = Number(s.boxWidth) || b.width;
    const x = Number(s.x);
    const anchor = t.getAttribute('text-anchor');
    const left = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
    this.renderer.setAttribute(hit, 'x', String(left));
    this.renderer.setAttribute(hit, 'y', String(b.y));
    this.renderer.setAttribute(hit, 'width', String(w));
    this.renderer.setAttribute(hit, 'height', String(b.height));
    const transform = t.getAttribute('transform');
    if (transform) this.renderer.setAttribute(hit, 'transform', transform);
    else this.renderer.removeAttribute(hit, 'transform');
  }

  /**
   * Dashed outline with two round handles over the selected boxed text, drawn
   * in the page (not in the poster, so it never ends up in downloads).
   */
  private updateBoxGuide(): void {
    if (!this.platformService.isBrowser() || this.loadOnly) return;
    const i = this.selectedLayer;
    const d: any = i !== null && i !== undefined && i >= 0 ? this.newFormGroupValue?.data?.[i] : null;
    const t = d?.text && usesTextLayout(d.text) ? this.layerElements[i as number] : null;
    const hit = t ? this.textHitAreas.get(t) : null;
    if (!hit || !hit.isConnected) {
      if (this.boxGuide) this.boxGuide.style.display = 'none';
      return;
    }
    const svg = this.el.nativeElement as SVGSVGElement;
    const host = svg.parentElement as HTMLElement;
    if (!this.boxGuide || this.boxGuide.parentElement !== host) {
      this.boxGuide?.remove();
      this.boxGuide = this.createBoxGuide();
      if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
      host.appendChild(this.boxGuide);
    }
    const ctm = (hit as any).getScreenCTM();
    if (!ctm) return;
    const x = Number(hit.getAttribute('x'));
    const y = Number(hit.getAttribute('y'));
    const w = Number(hit.getAttribute('width'));
    const h = Number(hit.getAttribute('height'));
    const pt = (px: number, py: number) => {
      const p = svg.createSVGPoint();
      p.x = px;
      p.y = py;
      return p.matrixTransform(ctm);
    };
    const p0 = pt(x, y);
    const p1 = pt(x + w, y);
    const p3 = pt(x, y + h);
    const c = pt(x + w / 2, y + h / 2);
    const sw = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    const sh = Math.hypot(p3.x - p0.x, p3.y - p0.y);
    const angle = (Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180) / Math.PI;
    const hr = host.getBoundingClientRect();
    const g = this.boxGuide.style;
    g.display = 'block';
    g.left = `${c.x - hr.left + host.scrollLeft - sw / 2}px`;
    g.top = `${c.y - hr.top + host.scrollTop - sh / 2}px`;
    g.width = `${sw}px`;
    g.height = `${sh}px`;
    g.transform = `rotate(${angle}deg)`;
    this.boxGuideIndex = i as number;
  }

  private createBoxGuide(): HTMLDivElement {
    const guide = document.createElement('div');
    guide.className = 'svg-box-guide';
    guide.setAttribute('aria-hidden', 'true');
    Object.assign(guide.style, {
      position: 'absolute',
      border: '1.5px dashed #0d6efd',
      pointerEvents: 'none',
      zIndex: '5',
      transformOrigin: 'center center',
      boxSizing: 'border-box',
    });
    (['left', 'right'] as const).forEach((side) => {
      const handle = document.createElement('div');
      handle.className = `svg-box-handle svg-box-handle-${side}`;
      handle.title = 'Drag to change the box width';
      Object.assign(handle.style, {
        position: 'absolute',
        top: '50%',
        [side]: '-9px',
        width: '16px',
        height: '16px',
        marginTop: '-8px',
        borderRadius: '50%',
        background: '#fff',
        border: '2px solid #0d6efd',
        boxShadow: '0 1px 3px rgba(0,0,0,.4)',
        cursor: 'ew-resize',
        pointerEvents: 'auto',
        touchAction: 'none',
      });
      handle.addEventListener('pointerdown', (e) => this.startBoxResize(e, side));
      guide.appendChild(handle);
    });
    return guide;
  }

  /** Drag a box handle: change the box width (and x when the fixed side moves). */
  private startBoxResize(e: PointerEvent, side: 'left' | 'right'): void {
    const index = this.boxGuideIndex;
    const d: any = this.newFormGroupValue?.data?.[index];
    const t = this.layerElements[index];
    const hit = t ? this.textHitAreas.get(t) : null;
    if (!d?.text || !hit) return;
    e.preventDefault();
    e.stopPropagation();
    const handle = e.target as HTMLElement;
    handle.setPointerCapture?.(e.pointerId);
    const svg = this.el.nativeElement as SVGSVGElement;
    const anchor = t.getAttribute('text-anchor') || 'start';
    const x0 = Number(d.text.x);
    const w0 = Number(d.text.boxWidth);
    const left0 = anchor === 'middle' ? x0 - w0 / 2 : anchor === 'end' ? x0 - w0 : x0;
    const right0 = left0 + w0;
    let last = 0;
    const move = (ev: PointerEvent) => {
      const now = Date.now();
      if (now - last < 50) return;
      last = now;
      const m = (hit as any).getScreenCTM()?.inverse();
      if (!m) return;
      const p = svg.createSVGPoint();
      p.x = ev.clientX;
      p.y = ev.clientY;
      const local = p.matrixTransform(m).x;
      let width: number;
      let x = x0;
      if (anchor === 'middle') {
        width = 2 * Math.abs(local - x0);
      } else if (side === 'left') {
        width = right0 - local;
        if (anchor === 'start') x = right0 - Math.max(20, width);
      } else {
        width = local - left0;
        if (anchor === 'end') x = left0 + Math.max(20, width);
      }
      width = Math.round(Math.max(20, width));
      this.boxResize.emit({ index, boxWidth: width, x: Math.round(x * 100) / 100 });
    };
    const up = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    this.updateBoxGuide();
  }

  /**
   * Text effects (gradient, outline, glow) and the background box. Only what is
   * switched on is drawn; the extra elements go just before the text so they
   * belong to its layer and are removed with it.
   */
  private applyTextDecor(t: any, s: any): void {
    const rect = applyTextDecor(t, s);
    if (rect) this.textBackgrounds.set(t, rect);
  }

  /** Fit a text's background box around it (also while it is dragged). */
  private syncTextBackground(t: any, s: any): void {
    const rect = this.textBackgrounds.get(t);
    if (rect) syncTextBackground(rect, t, s);
  }

  /** What a text layer shows: the chosen option's name for list layers, else its text. */
  private displayText(d: Data): string {
    const s: any = d.text;
    if (s.type === 'select' && s.controlName) {
      const option = (this.apiData?.[s.controlName] || []).find((o: any) => o.id == s.text);
      if (option) return (s.lang === 'gu' ? option.gu_name : option.name) ?? '';
      return d.title || '';
    }
    return s.text ?? '';
  }

  /** Rotate a boxed text layer around its real centre (or left/right edge, or the anchor point). */
  private applyTextRotation(t: any, s: any): void {
    applyTextRotation(t, s);
  }

  getTextWidth(text: string, fontSize: number, fontFamily: string): number {
    const svgText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    svgText.setAttribute('font-size', `${fontSize}px`);
    svgText.setAttribute('font-family', fontFamily);
    svgText.textContent = text;
    document.body.appendChild(svgText);
    const width = svgText.getBBox().width;
    document.body.removeChild(svgText);
    return width;
  }
  textFormat(text: string): string[] {
    const formattedText = text.replace(/\n/g, '\n').replace(/\n(?!\*{3})/g, '***\n');
    const lines = formattedText.split('\n');
    for (let i = 0; i < lines.length; i++) {
      lines[i] = lines[i].replace(/\*\*\*/g, '\u00A0').trim();
    }
    return lines;
  }
  calculateWH(image: ImageElement): { w: number, h: number } {
    let w = 320;
    let h = 320;
    const shape = image.shape;
    const aspectRatios: AspectRatios = {
      'circle': { ratio: 1, divisor: 1 },
      'ellipse': { ratio: 1, divisor: 1 },
      'rect': { ratio: 1, divisor: 1 },
      'rect_3_2': { ratio: 3, divisor: 2 },
      'rect_4_3': { ratio: 4, divisor: 3 },
      'rect_16_9': { ratio: 16, divisor: 9 },
      'rect_1_1': { ratio: 1, divisor: 1 },
      'rect_5_4': { ratio: 5, divisor: 4 },
      'rect_3_1': { ratio: 3, divisor: 1 },
      'rect_7_5': { ratio: 7, divisor: 5 },
      'rect_2_3': { ratio: 2, divisor: 3 },
      'rect_3_4': { ratio: 3, divisor: 4 },
      'rect_9_16': { ratio: 9, divisor: 16 },
      'rect_4_5': { ratio: 4, divisor: 5 },
      'rect_5_7': { ratio: 5, divisor: 7 }
    };
    const closestMatch = aspectRatios[shape];
    if (closestMatch) {
      const r = image.r; // Assuming r is the radius
      w = r * 2;
      h = (w * closestMatch.ratio) / closestMatch.divisor;
    } else {
      console.error('Aspect ratio not defined for shape:', shape);
    }

    return { w, h };
  }

  addDraggableBehavior(elements: any): void {
    const svg = this.el.nativeElement as SVGSVGElement;
    const showControls = elements.map(() => {
      return false;
    })
    elements.forEach((element: any, index: number) => {

      const eleData = this.newFormGroupValue.data[index]
      const { boxed } = eleData;
      if (element) {
        let isDragging = false;
        let isDragged = false;
        const bbox = element.getBBox();
        const x = bbox.x;
        const y = bbox.y;
        const width = bbox.width;
        const height = bbox.height;
        this.renderer.setAttribute(element, 'cursor', 'grab');
        const elementType = element.getAttribute('data-type');
        const onMouseDown = (event: MouseEvent) => {
          isDragging = true;
          isDragged = false;
          showControls.fill(false);
          showControls[index] = true;
          const svgPoint = this.getMousePosition(event, svg);
          const clickedX = svgPoint.x;
          const clickedY = svgPoint.y;
          let elementX = 0;
          let elementY = 0;
          if (['circle'].includes(elementType)) {
          } else {
          }
          this.renderer.setAttribute(element, 'cursor', 'grabbing');

          switch (elementType) {
            case 'circle':
            case 'ellipse':
              elementX = parseFloat(element.getAttribute('cx') || '0');
              elementY = parseFloat(element.getAttribute('cy') || '0');
              break;
            case 'svg':
              const pathBoundingBox = element.getBBox(); // Get the bounding box of the path
              elementX = pathBoundingBox.x;
              elementY = pathBoundingBox.y;
              break;
            case 'image':

              break;
            case 'g':
              const transformAttribute = element.getAttribute('transform');
              if (transformAttribute) {
                const match = transformAttribute.match(/translate\(([^,]+),([^)]+)\)/);
                if (match && match.length === 3) {
                  elementX = parseFloat(match[1]);
                  elementY = parseFloat(match[2]);
                }
              }
              break;
            default:
              elementX = parseFloat(element.getAttribute('x') || '0');
              elementY = parseFloat(element.getAttribute('y') || '0');
              break;
          }
          this.offsetX = elementX - clickedX;
          this.offsetY = elementY - clickedY;
          this.getSelected.emit({ index: index })
        };
        const onMouseMove = (event: MouseEvent) => {
          if (isDragging) {
            isDragged = true;
            const svgPoint = this.getMousePosition(event, svg);
            if (element) {
              let x, y;
              let r = 0;
              switch (elementType) {
                case 'circle':
                case 'ellipse':
                  x = parseFloat(element.getAttribute('cx') || '0');
                  y = parseFloat(element.getAttribute('cy') || '0');
                  r = parseFloat(element.getAttribute('r') || '0');
                  break;
                case 'g':
                  const transformAttribute = element.getAttribute('transform');
                  if (transformAttribute) {
                    const match = transformAttribute.match(/translate\(([^,]+),([^)]+)\)/);
                    if (match && match.length === 3) {
                      x = parseFloat(match[1]);
                      y = parseFloat(match[2]);
                    }
                  }
                  break;
                default:
                  x = parseFloat(element.getAttribute('x') || '0');
                  y = parseFloat(element.getAttribute('y') || '0');
                  break;
              }

              if (x !== undefined && y !== undefined) {
                const oX = svgPoint.x - x + this.offsetX;
                const oY = svgPoint.y - y + this.offsetY;
                const newX = x + oX;
                const newY = y + oY;

                let minX = 30 + r;
                let minY = 30 + r;
                let maxX = this.width - (element.getBBox().width + minX) + 2 * r;
                let maxY = this.height - (element.getBBox().height + minY) + 2 * r;

                const textAnchor = element.getAttribute('text-anchor');
                if (textAnchor) {
                  minY += element.getBBox().height / 2;
                  maxY += element.getBBox().height;
                  switch (textAnchor) {
                    case 'middle':
                      minX += element.getBBox().width / 2;
                      maxX += element.getBBox().width / 2;
                      break;
                    case 'start':
                      break;
                    case 'end':
                      minX += element.getBBox().width;
                      maxX += element.getBBox().width;
                      break;
                    default:
                      break;
                  }
                }

                const adjustedX = boxed ? Math.max(minX, Math.min(newX, maxX)) : newX;
                const adjustedY = boxed ? Math.max(minY, Math.min(newY, maxY)) : newY;

                switch (true) {
                  case !!eleData.circle || !!eleData.ellipse:
                    if (eleData.circle) {
                      eleData.circle.cx = adjustedX;
                      eleData.circle.cy = adjustedY;
                    }
                    if (eleData.ellipse) {
                      eleData.ellipse.cx = adjustedX;
                      eleData.ellipse.cy = adjustedY;
                    }
                    break;
                  case !!eleData.rect || !!eleData.text || !!eleData.image:
                    if (eleData.rect) {
                      eleData.rect.x = adjustedX;
                      eleData.rect.y = adjustedY;
                      const width = element.getBBox().width;
                      const height = element.getBBox().height;
                      const transformValue = `rotate(${eleData.rect.rotate || 0} ${adjustedX + width / 2} ${adjustedY + height / 2})`;
                      this.renderer.setAttribute(element, 'transform', transformValue);
                    }
                    if (eleData.text) {
                      eleData.text.x = adjustedX;
                      eleData.text.y = adjustedY;
                      // Update x/y on the element and tspans
                      this.renderer.setAttribute(element, 'x', adjustedX.toString());
                      this.renderer.setAttribute(element, 'y', adjustedY.toString());
                      const tspanElements = element.getElementsByTagName('tspan');
                      if (tspanElements.length > 0) {
                        for (let i = 0; i < tspanElements.length; i++) {
                          this.renderer.setAttribute(tspanElements[i], 'x', adjustedX.toString());
                        }
                      }
                      if (usesTextLayout(eleData.text)) {
                        this.applyTextRotation(element, eleData.text);
                      } else {
                      // Sync Drag Pivot with user-selected Render Pivot origin
                      let cx = adjustedX;
                      let cy = adjustedY;
                      const originPref = Number(eleData.text.originX || 0);
                      if (originPref !== 1) { // 1 = Anchor
                        let bbox = { x: adjustedX, y: adjustedY, width: 0, height: 0 };
                        try { bbox = element.getBBox(); } catch (e) { /* iOS fallback */ }
                        
                        const textAnchor = element.getAttribute('text-anchor');
                        if (originPref === 2) {
                           cx = (textAnchor === 'middle') ? adjustedX - bbox.width/2 : (textAnchor === 'end' ? adjustedX - bbox.width : adjustedX);
                        } else if (originPref === 3) {
                           cx = (textAnchor === 'middle') ? adjustedX + bbox.width/2 : (textAnchor === 'end' ? adjustedX : adjustedX + bbox.width);
                        } else {
                           if (textAnchor === 'middle') cx = adjustedX;
                           else if (textAnchor === 'end') cx = adjustedX - bbox.width / 2;
                           else cx = adjustedX + bbox.width / 2;
                        }
                        cy = adjustedY - ((eleData.text.fs || 40) * 0.35);
                      }
                      const transformValue = `rotate(${eleData.text.rotate || 0} ${cx} ${cy})`;
                      this.renderer.setAttribute(element, 'transform', transformValue);
                      }
                      this.syncTextBackground(element, eleData.text);
                      this.syncTextHitArea(element, eleData.text);
                      this.updateBoxGuide();
                    }
                    if (eleData.image) {
                      eleData.image.x = adjustedX;
                      eleData.image.y = adjustedY;
                      const width = element.getBBox().width;
                      const height = element.getBBox().height;
                      const transformValue = `rotate(${eleData.image.rotate || 0} ${adjustedX + width / 2} ${adjustedY + height / 2})`;
                      this.renderer.setAttribute(element, 'transform', transformValue);
                    }
                    break;
                  default:
                    console.log('Element data not found');
                    break;
                }

                switch (elementType) {
                  case 'circle':
                  case 'ellipse':
                    this.renderer.setAttribute(element, 'cx', adjustedX.toString());
                    this.renderer.setAttribute(element, 'cy', adjustedY.toString());
                    break;
                  case 'rect':
                    this.renderer.setAttribute(element, 'x', adjustedX.toString());
                    this.renderer.setAttribute(element, 'y', adjustedY.toString());
                    break;
                  case 'svg':
                    // Logic for handling SVG elements
                    break;
                  case 'image':
                    // Logic for handling image elements
                    break;
                  case 'g':
                    this.renderer.setAttribute(element, 'transform', `translate(${adjustedX},${adjustedY})`);
                    break;
                  default:
                    this.renderer.setAttribute(element, 'x', adjustedX.toString());
                    this.renderer.setAttribute(element, 'y', adjustedY.toString());
                    break;
                }
              }
            }
          }
        };

        const onMouseUp = () => {
          isDragging && isDragged && this.dataChanges.emit({ data: eleData, index: index });
          isDragging = false;
          this.renderer.setAttribute(element, 'cursor', 'grab');
        };
        const mousedownListener = this.renderer.listen(element, 'mousedown', onMouseDown);
        const touchstartListener = this.renderer.listen(element, 'touchstart', onMouseDown);
        // Boxed text: the whole box can be grabbed, not only the letters.
        const hitArea = this.textHitAreas.get(element);
        if (hitArea && !this.loadOnly) {
          this.renderer.setAttribute(hitArea, 'cursor', 'grab');
          this.eventListeners.push(
            this.renderer.listen(hitArea, 'mousedown', onMouseDown),
            this.renderer.listen(hitArea, 'touchstart', onMouseDown),
          );
        }
        const mousemoveListener = this.renderer.listen(svg, 'mousemove', onMouseMove);
        const touchmoveListener = this.renderer.listen(svg, 'touchmove', onMouseMove);
        const mouseupListener = this.renderer.listen(svg, 'mouseup', onMouseUp);
        const mouseleaveListener = this.renderer.listen(svg, 'mouseleave', onMouseUp);
        const touchendListener = this.renderer.listen(svg, 'touchend', onMouseUp);
        !this.loadOnly && this.eventListeners.push(mousedownListener, touchstartListener, mousemoveListener,
          touchmoveListener, mouseupListener, mouseleaveListener,
          touchendListener);
      }
    });
  }
  getMousePosition(evt: TouchEvent | MouseEvent, svg: SVGSVGElement): { x: number, y: number } {
    evt.preventDefault();
    const touchOrMouse = 'touches' in evt ? evt.touches[0] : evt;
    const CTM = svg.getScreenCTM();
    return {
      x: (touchOrMouse.clientX - CTM!.e) / CTM!.a,
      y: (touchOrMouse.clientY - CTM!.f) / CTM!.d
    };
  }
  removeEventListeners() {
    this.eventListeners.forEach(removeListener => removeListener());
    this.eventListeners = [];
  }
  ngOnDestroy() {
    this.boxGuide?.remove();
    this.removeEventListeners();
    this.destroy$.next();
    this.destroy$.complete();
    this.postDataSetSubject?.unsubscribe();
    this.destroy$.next();
    this.destroy$.complete();
  }
}
