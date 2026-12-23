/**
 * Smaller copies of images served by our image API.
 *
 * `/user-img/uploads/:id` accepts `thumb=small|medium|large`
 * (100, 300 and 600 px wide). Other addresses are returned unchanged.
 */
export type ImageSize = 'small' | 'medium' | 'large';

export function sizedImageUrl(url: string | null | undefined, size: ImageSize): string {
  if (!url || !/\/user-img\/uploads\//.test(url) || /[?&]thumb=/.test(url)) {
    return url || '';
  }
  return `${url}${url.includes('?') ? '&' : '?'}thumb=${size}`;
}
