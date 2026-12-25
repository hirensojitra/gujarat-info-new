/** Where a signed-in user lands when no page was asked for. */
export const LANDING_PAGE = '/home';

/**
 * The page to open after signing in: the one asked for when it is a page of
 * this site, otherwise the landing page. Sign-in pages don't count, so nobody
 * is sent round in a circle.
 */
export function safeReturnUrl(url: unknown): string {
  if (typeof url !== 'string' || !/^\/(?![/\\])/.test(url)) return LANDING_PAGE;
  if (/[\u0000-\u001f\\]/.test(url)) return LANDING_PAGE;
  if (/^\/authentication(?![\w-])/.test(url)) return LANDING_PAGE;
  return url;
}
