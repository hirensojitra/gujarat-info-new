/**
 * Guards for SVG <text> presentation attributes built from a post's
 * `data[].text` JSON.
 *
 * Several stored defaults are 0, but for some attributes 0 does not mean
 * "off". The main case: `font-size-adjust: 0` means zero-height text (it is
 * not the same as `none`). WebKit/Safari applies the SVG presentation
 * attribute, so the text renders 0px tall and disappears on iPhone, while
 * Chrome ignores the attribute and shows it.
 */

/** Returns a positive number, or null for 0, "0", "", "none", negative or non-numeric values. */
export function normalizeFontSizeAdjust(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function isPositiveNumber(value: unknown): boolean {
  if (value === null || value === undefined || value === '') return false;
  const num = Number(value);
  return Number.isFinite(num) && num > 0;
}

/**
 * Returns a copy of the attribute map without values that break or hide text:
 * - `font-size-adjust` unless it is a positive number
 * - `kerning` (deprecated SVG attribute)
 * - `textLength` / `lengthAdjust` unless textLength is a positive number
 * - `stroke` when `stroke-width` is missing or 0
 */
export function sanitizeSvgTextAttributes(
  attrs: Record<string, string>
): Record<string, string> {
  const out: Record<string, string> = { ...attrs };

  if (!isPositiveNumber(out['font-size-adjust'])) {
    delete out['font-size-adjust'];
  }

  delete out['kerning'];

  if (!isPositiveNumber(out['textLength'])) {
    delete out['textLength'];
    delete out['lengthAdjust'];
  }

  if (!isPositiveNumber(out['stroke-width'])) {
    delete out['stroke'];
  }

  return out;
}

/**
 * Turns `fontSizeAdjust` values of 0 / "0" / "" into null in every
 * `data[].text` of a post. Changes the post in place and also returns it.
 */
export function normalizePostTextData<T>(post: T): T {
  const data = (post as any)?.data;
  if (Array.isArray(data)) {
    for (const item of data) {
      const text = item?.text;
      if (text && typeof text === 'object' && 'fontSizeAdjust' in text) {
        text.fontSizeAdjust = normalizeFontSizeAdjust(text.fontSizeAdjust);
      }
    }
  }
  return post;
}
