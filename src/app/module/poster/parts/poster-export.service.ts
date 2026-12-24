import { Injectable } from '@angular/core';
import { FontService } from 'src/app/common/services/fonts.service';

/**
 * Turns the drawn poster into a PNG. The poster's fonts are put inside the SVG first,
 * because an SVG drawn into a canvas cannot load fonts from outside itself.
 */
@Injectable({ providedIn: 'root' })
export class PosterExportService {
  private fontCache = new Map<string, Promise<string>>();

  constructor(private fontService: FontService) {}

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
    for (const [family, weights] of this.fontsUsed(svg)) {
      for (const weight of weights) {
        const data = await this.fontAsBase64(`assets/fonts/${this.fontService.getFontPath(family, weight)}.ttf`);
        const rule = `@font-face {
          font-family: '${family}';
          font-style: normal;
          font-weight: ${weight};
          font-stretch: 100%;
          font-display: swap;
          src: url(data:font/truetype;base64,${data}) format('truetype');
        }`;
        if (!have.includes(rule) && !add.includes(rule)) add += rule;
      }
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

  private fontAsBase64(url: string): Promise<string> {
    let p = this.fontCache.get(url);
    if (!p) {
      p = fetch(url)
        .then((r) => r.arrayBuffer())
        .then((buf) => {
          // In pieces: String.fromCharCode on a whole font at once overflows the call stack.
          const bytes = new Uint8Array(buf);
          let bin = '';
          for (let i = 0; i < bytes.length; i += 0x8000) {
            bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000) as unknown as number[]);
          }
          return btoa(bin);
        });
      p.catch(() => this.fontCache.delete(url));
      this.fontCache.set(url, p);
    }
    return p;
  }
}
