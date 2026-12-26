/**
 * Drawing of boxed text and text effects, shared by the editors' drawer
 * (SvgResponseDirective) and the public poster page, so a poster looks the
 * same in the editor, on the public page and in every download.
 *
 * Plain DOM only. Browser only: callers must not use it during server rendering.
 */
import { layoutText } from './text-layout.helper';

const NS = 'http://www.w3.org/2000/svg';

let decorSeq = 0;

/** Wait (up to 2 s) for the layer's font, so it is measured with the real letters. */
export async function textFontsReady(s: any, fs: number, sample: string): Promise<void> {
  const fonts = (document as any).fonts;
  if (!fonts?.load) return;
  const font = `${s.fontStyle?.italic ? 'italic ' : ''}${s.fw || 400} ${fs}px "${s.fontFamily || 'Hind Vadodara'}"`;
  try {
    await Promise.race([fonts.load(font, sample || 'a'), new Promise((r) => setTimeout(r, 2000))]);
  } catch {
    /* draw with whatever font is available */
  }
}

/**
 * Fill `t` with the wrapped, shrunk or cut lines of `display` for its box.
 * `t` keeps its place in the svg when it is already there; otherwise it is appended.
 * Any lines `t` had before are replaced.
 */
export async function layoutTextInto(svg: SVGSVGElement, t: SVGTextElement, s: any, display: string): Promise<void> {
  const fs = Number(s.fs) || 40;
  await textFontsReady(s, fs, display);

  // Measure with a hidden copy of this text, so font, weight, spacing and case all match.
  const probe = t.cloneNode(false) as SVGTextElement;
  ['transform', 'filter', 'textLength', 'lengthAdjust'].forEach((a) => probe.removeAttribute(a));
  probe.setAttribute('visibility', 'hidden');
  svg.appendChild(probe);
  const measure = (str: string, size: number) => {
    probe.setAttribute('font-size', `${size}px`);
    probe.textContent = str;
    return probe.getComputedTextLength();
  };
  let result;
  try {
    result = layoutText(display, s, fs, s.lineHeight, measure);
  } finally {
    svg.removeChild(probe);
  }

  while (t.firstChild) t.removeChild(t.firstChild);
  t.setAttribute('font-size', `${result.fs}px`);
  t.removeAttribute('textLength');
  t.setAttribute('data-layout', s.layout);
  if (result.truncated) t.setAttribute('data-truncated', 'true');
  else t.removeAttribute('data-truncated');
  const gap = result.fs * (Number(s.lineHeight) > 0 ? Number(s.lineHeight) : 1.5);
  const boxWidth = Number(s.boxWidth);
  const baseWordSpacing = Number(s.wordSpacing) || 0;
  result.lines.forEach((line, i) => {
    const span = document.createElementNS(NS, 'tspan');
    span.setAttribute('x', String(s.x));
    if (i > 0) span.setAttribute('dy', `${gap}px`);
    span.appendChild(document.createTextNode(line.text || ' '));
    const spaces = (line.text.match(/ /g) || []).length;
    if (line.justify && spaces > 0 && line.width < boxWidth) {
      span.style.setProperty('word-spacing', `${baseWordSpacing + (boxWidth - line.width) / spaces}px`);
    }
    t.appendChild(span);
  });
  if (t.parentNode !== svg) svg.appendChild(t);

  // Which part of the text block sits on y.
  const v = s.vAlign;
  if (v && v !== 'baseline' && t.firstChild) {
    const b = t.getBBox();
    const target = v === 'top' ? b.y : v === 'middle' ? b.y + b.height / 2 : b.y + b.height;
    const delta = Number(s.y) - target;
    if (Math.abs(delta) > 0.01) {
      (t.firstChild as Element).setAttribute('dy', `${(Number(s.dy) || 0) + delta}px`);
    }
  }
}

/** Rotate a boxed text layer around its real centre (or left/right edge, or the anchor point). */
export function applyTextRotation(t: SVGGraphicsElement, s: any): void {
  const rotate = Number(s.rotate) || 0;
  if (!rotate) {
    t.removeAttribute('transform');
    return;
  }
  let cx = Number(s.x);
  let cy = Number(s.y);
  const pref = Number(s.originX || 0);
  if (pref !== 1) {
    try {
      const b = t.getBBox();
      cy = b.y + b.height / 2;
      cx = pref === 2 ? b.x : pref === 3 ? b.x + b.width : b.x + b.width / 2;
    } catch {
      /* keep the anchor point */
    }
  }
  t.setAttribute('transform', `rotate(${rotate} ${cx} ${cy})`);
}

/**
 * Text effects (gradient, outline, glow), the shadow and the background box. Only what is
 * switched on is drawn; the extra elements go just before the text (which must
 * already be in the svg) so they belong to its layer. Returns the background
 * box, if one was drawn, so the caller can keep it fitted while dragging.
 */
export function applyTextDecor(t: SVGTextElement, s: any): SVGRectElement | null {
  const parent = t.parentNode;
  if (!parent) return null;
  const fx = s?.textEffects;
  const on = (k: string) => !!fx?.enable && !!fx?.[k]?.enable;
  const make = (tag: string, attrs: Record<string, string | number>) => {
    const el = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
    return el;
  };
  let defs: Element | null = null;
  const addDef = (el: Element) => {
    if (!defs) {
      defs = make('defs', {});
      parent.insertBefore(defs, t);
    }
    defs.appendChild(el);
  };
  const merge = (inputs: string[], attrs: Record<string, string>) => {
    const el = make('feMerge', attrs);
    inputs.forEach((n) => el.appendChild(make('feMergeNode', { in: n })));
    return el;
  };
  const uid = () => `pt-${Math.random().toString(36).slice(2, 8)}${(decorSeq++).toString(36)}`;

  if (on('gradient')) {
    const g = fx.gradient;
    const dir = String(g.direction || 'horizontal').toLowerCase();
    const end = dir === 'vertical' ? ['0%', '100%'] : dir === 'diagonal' ? ['100%', '100%'] : ['100%', '0%'];
    const id = uid();
    const lg = make('linearGradient', { id, x1: '0%', y1: '0%', x2: end[0], y2: end[1] });
    lg.appendChild(make('stop', { offset: '0%', 'stop-color': g.startColor || '#ffffff' }));
    lg.appendChild(make('stop', { offset: '100%', 'stop-color': g.endColor || '#000000' }));
    addDef(lg);
    t.setAttribute('fill', `url(#${id})`);
  }

  if (on('outline')) {
    const o = fx.outline;
    const width = Number(o.width) || 0;
    if (width > 0) {
      // The stroke is painted under the letters, so double it to show `width` outside them.
      t.setAttribute('stroke', o.color || '#000000');
      t.setAttribute('stroke-width', String(width * 2));
      t.setAttribute('stroke-opacity', '1');
      t.setAttribute('paint-order', 'stroke fill');
      t.setAttribute('stroke-linejoin', o.strokeLinejoin || 'round');
      if (o.strokeDasharray) t.setAttribute('stroke-dasharray', String(o.strokeDasharray));
    }
  }

  const shadow = s?.textShadow?.enable ? s.textShadow : null;
  if (on('glow') || shadow) {
    // One SVG filter for both. Safari ignores CSS drop-shadow() on SVG text, and lists of filters.
    const id = uid();
    const glowBlur = Number(fx?.glow?.blur) > 0 ? Number(fx.glow.blur) : 6;
    const dx = Number(shadow?.offsetX) || 0;
    const dy = Number(shadow?.offsetY) || 0;
    const blur = Math.max(0, Number(shadow?.blur) || 0);
    const margin = shadow ? shadowMargin(t, Number(s.fs) || 40, dx, dy, blur, on('glow') ? glowBlur : 0) : 50;
    const f = make('filter', { id, x: `-${margin}%`, y: `-${margin}%`, width: `${100 + margin * 2}%`, height: `${100 + margin * 2}%` });
    if (on('glow')) {
      f.appendChild(make('feGaussianBlur', { in: 'SourceAlpha', stdDeviation: glowBlur, result: 'blur' }));
      f.appendChild(make('feFlood', { 'flood-color': fx.glow.color || '#ffffff' }));
      f.appendChild(make('feComposite', { in2: 'blur', operator: 'in', result: 'glow' }));
      f.appendChild(merge(['glow', 'glow', 'SourceGraphic'], { result: 'text' }));
    }
    if (shadow) {
      // Mixed as Chrome mixes drop-shadow(): plain colours, but the glow's own way after a glow.
      const mix: Record<string, string> = on('glow') ? {} : { 'color-interpolation-filters': 'sRGB' };
      const from = on('glow') ? 'text' : 'SourceGraphic';
      f.appendChild(make('feOffset', { ...mix, in: from, dx, dy, result: 'moved' }));
      // Some browsers draw nothing for a blur of 0, so it is left out then.
      if (blur > 0) f.appendChild(make('feGaussianBlur', { ...mix, in: 'moved', stdDeviation: blur, result: 'moved' }));
      f.appendChild(make('feFlood', { ...mix, 'flood-color': shadow.color || '#000000', result: 'colour' }));
      f.appendChild(make('feComposite', { ...mix, in: 'colour', in2: 'moved', operator: 'in', result: 'shadow' }));
      f.appendChild(merge(['shadow', from], mix));
    }
    addDef(f);
    t.setAttribute('filter', `url(#${id})`);
  }

  if (s?.bgEnable) {
    const rect = make('rect', { 'data-role': 'text-background', 'pointer-events': 'none' }) as SVGRectElement;
    parent.insertBefore(rect, t);
    syncTextBackground(rect, t, s);
    return rect;
  }
  return null;
}

/** Room around the text for its shadow, in % of the text's own size. Kept small: a phone blurs a big area badly. */
function shadowMargin(t: SVGTextElement, fs: number, dx: number, dy: number, blur: number, glow: number): number {
  let side = fs;
  try {
    const b = t.getBBox();
    // The text may still change (typing, or its font arriving), so never count on more than its font size.
    side = Math.min(fs, b.width || fs, b.height || fs);
  } catch {
    /* use the font size */
  }
  const stroke = parseFloat(t.getAttribute('stroke-width') || '') || 0;
  const reach = Math.max(Math.abs(dx), Math.abs(dy)) + (blur + glow) * 3 + stroke;
  return Math.max(10, Math.ceil((reach / Math.max(side, 1)) * 100));
}

/** Fit a text's background box around it (also while it is dragged). */
export function syncTextBackground(rect: SVGRectElement, t: SVGTextElement, s: any): void {
  let b: DOMRect;
  try {
    b = t.getBBox();
  } catch {
    return;
  }
  const fs = parseFloat(t.getAttribute('font-size') || '') || Number(s.fs) || 40;
  const pad = Number(s.bgPadding) >= 0 && s.bgPadding !== null && s.bgPadding !== '' ? Number(s.bgPadding) : Math.round(fs * 0.3);
  const opacity = Number(s.bgOpacity ?? 100);
  const attrs: Record<string, string> = {
    x: String(b.x - pad),
    y: String(b.y - pad),
    width: String(Math.max(0, b.width + pad * 2)),
    height: String(Math.max(0, b.height + pad * 2)),
    rx: String(Math.max(0, Number(s.bgRadius) || 0)),
    fill: s.backgroundColor || '#000000',
    'fill-opacity': String(Math.min(100, Math.max(0, isNaN(opacity) ? 100 : opacity)) / 100),
  };
  Object.entries(attrs).forEach(([k, v]) => rect.setAttribute(k, v));
  const transform = t.getAttribute('transform');
  if (transform) rect.setAttribute('transform', transform);
  else rect.removeAttribute('transform');
}

/** True when a text layer uses anything this helper draws. */
export function usesTextDecor(s: any): boolean {
  const fx = s?.textEffects;
  return !!s?.bgEnable || !!s?.textShadow?.enable || (!!fx?.enable && ['gradient', 'outline', 'glow'].some((k) => !!fx?.[k]?.enable));
}
