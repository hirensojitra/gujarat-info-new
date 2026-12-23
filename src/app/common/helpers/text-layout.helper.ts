/**
 * Text layout for poster text layers: how text fits inside its box.
 *
 *  - 'single'    one line, never wraps; shrinks, then ends with "…".
 *  - 'lines'     wraps inside the box width, at most `maxLines` lines;
 *                shrinks, then ends the last line with "…".
 *  - 'paragraph' wraps freely inside the box width; with a box height it
 *                shrinks to fit that height, then ends with "…".
 *
 * A layer without `layout` (all posters made before this) is drawn the old
 * way: lines only where Enter was pressed, no box.
 */

export type TextLayoutMode = 'single' | 'lines' | 'paragraph';
export type TextVAlign = 'baseline' | 'top' | 'middle' | 'bottom';

/** The settings a text layer can have for its box. All optional. */
export interface TextLayoutSettings {
  layout?: TextLayoutMode | null;
  /** Box width in poster pixels. Required for any layout to take effect. */
  boxWidth?: number | null;
  /** Paragraph only: the text shrinks/cuts to fit this height. */
  boxHeight?: number | null;
  /** 'lines' only. Default 2. */
  maxLines?: number | null;
  /** Smallest font size the text may shrink to. Default: half the font size. */
  minFs?: number | null;
  /** End with "…" when the text still doesn't fit at the smallest size. Default true. */
  ellipsis?: boolean | null;
  /** Stretch every full line to the box width (not the last line of a paragraph). */
  justify?: boolean | null;
  /** Which part of the text block sits on y. Default 'baseline' (first line's baseline, as before). */
  vAlign?: TextVAlign | null;
}

export interface LaidOutLine {
  text: string;
  width: number;
  /** Stretch this line to the box width when justifying. */
  justify: boolean;
}

export interface TextLayoutResult {
  lines: LaidOutLine[];
  /** Font size actually used (smaller than asked when the text was shrunk). */
  fs: number;
  /** The text was cut (with or without "…"). */
  truncated: boolean;
  /** The text is still wider/taller than its box. */
  overflow: boolean;
}

/** Width of `text` at font size `fs`, in poster pixels. */
export type MeasureFn = (text: string, fs: number) => number;

const ELLIPSIS = '…';

/**
 * Background box behind a text layer. The colour is the layer's existing
 * `backgroundColor`; it is only drawn when `bgEnable` is true (old posters all
 * have a stored white colour that was never shown).
 */
export interface TextBackgroundSettings {
  bgEnable?: boolean | null;
  /** 0-100, default 100. */
  bgOpacity?: number | null;
  /** Corner radius in poster pixels, default 0. */
  bgRadius?: number | null;
  /** Space around the text in poster pixels, default 30% of the font size. */
  bgPadding?: number | null;
}

/** Form controls for the background box settings. */
export function textBackgroundFormConfig(t: TextBackgroundSettings | null | undefined): Record<string, any[]> {
  return {
    bgEnable: [t?.bgEnable ?? false],
    bgOpacity: [t?.bgOpacity ?? 100],
    bgRadius: [t?.bgRadius ?? 0],
    bgPadding: [t?.bgPadding ?? null],
  };
}

/** True when this layer uses a box (new layout); false for old layers. */
export function usesTextLayout(t: TextLayoutSettings | null | undefined): boolean {
  return !!t && !!t.layout && ['single', 'lines', 'paragraph'].includes(t.layout) && Number(t.boxWidth) > 0;
}

/** Form controls for the layout settings, for the editors' text form groups. */
export function textLayoutFormConfig(t: TextLayoutSettings | null | undefined): Record<string, any[]> {
  return {
    layout: [t?.layout ?? null],
    boxWidth: [t?.boxWidth ?? null],
    boxHeight: [t?.boxHeight ?? null],
    maxLines: [t?.maxLines ?? null],
    minFs: [t?.minFs ?? null],
    ellipsis: [t?.ellipsis ?? null],
    justify: [t?.justify ?? null],
    vAlign: [t?.vAlign ?? null],
  };
}

/** Split into user-visible characters, so Gujarati letters with their signs stay together. */
function graphemes(s: string): string[] {
  const Seg = (Intl as any)?.Segmenter;
  if (Seg) {
    return Array.from(new Seg(undefined, { granularity: 'grapheme' }).segment(s), (x: any) => x.segment);
  }
  return Array.from(s);
}

export function layoutText(
  rawText: string,
  settings: TextLayoutSettings,
  fs: number,
  lineHeight: number,
  measure: MeasureFn,
): TextLayoutResult {
  const mode = settings.layout as TextLayoutMode;
  const W = Number(settings.boxWidth);
  const lh = Number(lineHeight) > 0 ? Number(lineHeight) : 1.5;
  const maxFs = Math.max(1, Number(fs) || 1);
  const minFs = Math.min(maxFs, Math.max(1, Number(settings.minFs) > 0 ? Number(settings.minFs) : Math.round(maxFs / 2)));
  const allowEllipsis = settings.ellipsis !== false;
  const text = (rawText ?? '').replace(/\r\n?/g, '\n');

  const cache = new Map<string, number>();
  const width = (s: string, size: number) => {
    const key = size + '\u0000' + s;
    let w = cache.get(key);
    if (w === undefined) {
      w = s ? measure(s, size) : 0;
      cache.set(key, w);
    }
    return w;
  };

  /** Lines a block of text takes at a font size, greedy by words. */
  const wrap = (size: number): { text: string; justify: boolean }[] => {
    if (mode === 'single') {
      return [{ text: text.replace(/\s*\n\s*/g, ' ').trim(), justify: false }];
    }
    const out: { text: string; justify: boolean }[] = [];
    for (const para of text.split('\n')) {
      const words = para.split(/\s+/).filter(Boolean);
      if (!words.length) {
        out.push({ text: '', justify: false });
        continue;
      }
      let cur = '';
      const start = out.length;
      for (const word of words) {
        const cand = cur ? cur + ' ' + word : word;
        if (width(cand, size) <= W) {
          cur = cand;
          continue;
        }
        if (cur) out.push({ text: cur, justify: true });
        if (width(word, size) <= W) {
          cur = word;
          continue;
        }
        // A single word wider than the box: break it between letters.
        cur = '';
        for (const g of graphemes(word)) {
          if (cur && width(cur + g, size) > W) {
            out.push({ text: cur, justify: false });
            cur = g;
          } else {
            cur += g;
          }
        }
      }
      if (cur) out.push({ text: cur, justify: false });
      if (out.length > start) out[out.length - 1].justify = false; // last line of a paragraph
    }
    return out;
  };

  /** Most lines that fit, or Infinity when there is no limit. */
  const lineLimit = (size: number): number => {
    if (mode === 'single') return 1;
    if (mode === 'lines') return Math.max(1, Math.floor(Number(settings.maxLines) || 2));
    const H = Number(settings.boxHeight);
    if (H > 0) return Math.max(1, Math.floor((H - size) / (size * lh)) + 1);
    return Infinity;
  };

  const fits = (lines: { text: string }[], size: number) =>
    lines.length <= lineLimit(size) && lines.every((l) => width(l.text, size) <= W + 0.5);

  const finish = (lines: { text: string; justify: boolean }[], size: number, truncated: boolean): TextLayoutResult => {
    const laid = lines.map((l) => ({ text: l.text, width: width(l.text, size), justify: !!settings.justify && l.justify }));
    return {
      lines: laid,
      fs: size,
      truncated,
      overflow: laid.length > lineLimit(size) || laid.some((l) => l.width > W + 0.5),
    };
  };

  // 1. Fits at the chosen size?
  let lines = wrap(maxFs);
  if (fits(lines, maxFs)) return finish(lines, maxFs, false);

  // 2. Largest size (half-pixel steps) between minFs and fs that fits.
  let lo = minFs;
  let hi = maxFs;
  let best: number | null = null;
  if (fits(wrap(minFs), minFs)) {
    best = minFs;
    while (hi - lo > 0.5) {
      const mid = Math.round(((lo + hi) / 2) * 2) / 2;
      if (mid <= lo || mid >= hi) break;
      if (fits(wrap(mid), mid)) {
        best = mid;
        lo = mid;
      } else {
        hi = mid;
      }
    }
  }
  if (best !== null) return finish(wrap(best), best, false);

  // 3. Still too long at the smallest size: cut it.
  const size = minFs;
  lines = wrap(size);
  const limit = lineLimit(size);
  if (mode === 'single' && !allowEllipsis) return finish(lines, size, false);
  let truncated = false;
  if (lines.length > limit) {
    lines = lines.slice(0, limit);
    lines[lines.length - 1] = { ...lines[lines.length - 1], justify: false };
    truncated = true;
  }
  if (allowEllipsis) {
    const last = lines.length - 1;
    const needsMark = truncated || width(lines[last].text, size) > W;
    if (needsMark) {
      let chars = graphemes(lines[last].text);
      while (chars.length && width(chars.join('').trimEnd() + ELLIPSIS, size) > W) chars.pop();
      lines[last] = { text: chars.join('').trimEnd() + ELLIPSIS, justify: false };
      truncated = true;
    }
  }
  return finish(lines, size, truncated);
}
