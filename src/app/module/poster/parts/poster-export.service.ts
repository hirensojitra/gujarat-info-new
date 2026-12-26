import { Injectable } from '@angular/core';
import { FontService } from 'src/app/common/services/fonts.service';

/**
 * Turns the drawn poster into a PNG. The poster's fonts are put inside the SVG first,
 * because an SVG drawn into a canvas cannot load fonts from outside itself.
 */
@Injectable({ providedIn: 'root' })
export class PosterExportService {
  private fontCache = new Map<string, Promise<string | null>>();

  constructor(private fontService: FontService) {}

  /** Fetch the poster's fonts ahead, while the visitor fills the form, so the picture is quick to make. */
  prepare(svg: SVGElement | HTMLElement | undefined): void {
    // If this fails, toPng() tries again and reports it.
    if (svg) this.loadFonts(svg).catch(() => undefined);
  }

  /** A PNG data URL of the poster at its full size (the SVG's viewBox). */
  async toPng(svg: SVGElement | HTMLElement): Promise<string> {
    const [, , width, height] = (svg.getAttribute('viewBox') || '').split(' ').map(Number);
    await this.embedFonts(svg);
    const markup = new XMLSerializer().serializeToString(svg);
    // A Blob URL, not base64: btoa() on a large SVG fails on iOS.
    const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }));
    try {
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('The poster could not be turned into an image'));
        img.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d')?.drawImage(image, 0, 0);
      return canvas.toDataURL('image/png');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /** Add an @font-face rule (with the font file inside it) for each font and weight the text uses. */
  private async embedFonts(svg: SVGElement | HTMLElement): Promise<void> {
    const NS = 'http://www.w3.org/2000/svg';
    const defs = svg.querySelector('defs') || svg.appendChild(document.createElementNS(NS, 'defs'));
    const style: Element = defs.querySelector('style') || defs.appendChild(document.createElementNS(NS, 'style'));
    const have = style.textContent || '';
    let add = '';
    for (const { family, weight, data } of await this.loadFonts(svg)) {
      if (!data) continue;
      const rule = `@font-face {
          font-family: '${family}';
          font-style: normal;
          font-weight: ${weight};
          font-stretch: 100%;
          font-display: swap;
          src: url(data:font/woff2;base64,${data}) format('woff2');
        }`;
      if (!have.includes(rule) && !add.includes(rule)) add += rule;
    }
    if (add) style.textContent = have + add;
  }

  private fontsUsed(svg: SVGElement | HTMLElement): Map<string, Set<string>> {
    const used = new Map<string, Set<string>>();
    svg.querySelectorAll('text').forEach((text) => {
      const family = text.getAttribute('font-family')?.split(',')[0].replace(/['"]/g, '').trim();
      if (!family) return;
      if (!used.has(family)) used.set(family, new Set());
      used.get(family)!.add(text.getAttribute('font-weight') || 'normal');
    });
    return used;
  }

  /** All the poster's fonts, fetched at the same time. */
  private loadFonts(svg: SVGElement | HTMLElement): Promise<{ family: string; weight: string; data: string | null }[]> {
    const wanted = [...this.fontsUsed(svg)].flatMap(([family, weights]) => [...weights].map((weight) => ({ family, weight })));
    return Promise.all(
      wanted.map(async ({ family, weight }) => {
        const path = this.fontService.getFontPath(family, weight);
        const regular = this.fontService.getFontPath(family, '');
        const data = (await this.fontAsBase64(path)) ?? (path === regular ? null : await this.fontAsBase64(regular));
        return { family, weight, data };
      })
    );
  }

  /** The font file as base64, or null when we have no such file. No connection is an error, so it can be tried again. */
  private fontAsBase64(path: string): Promise<string | null> {
    let p = this.fontCache.get(path);
    if (!p) {
      p = fetch(`assets/fonts/${path}.woff2`).then(async (r) => {
        if (r.status === 404) return null;
        if (!r.ok) throw new Error(`Font ${path}: ${r.status}`);
        // In pieces: String.fromCharCode on a whole font at once overflows the call stack.
        const bytes = new Uint8Array(await r.arrayBuffer());
        let bin = '';
        for (let i = 0; i < bytes.length; i += 0x8000) {
          bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000) as unknown as number[]);
        }
        return btoa(bin);
      });
      p.catch(() => this.fontCache.delete(path));
      this.fontCache.set(path, p);
    }
    return p;
  }
}
