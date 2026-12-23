import { environment } from 'src/environments/environment';

/**
 * Addresses of our own API that posts have saved in their data (for example
 * the village list of a "select" text layer).
 */
const SAVED_API_ROOTS = ['https://api.postnew.in/api/v1', 'http://api.postnew.in/api/v1'];

/**
 * Send requests for our own API to the server this app is running against,
 * so a local or staging build doesn't read the live server. The saved post
 * data is not changed. Other addresses are returned unchanged.
 */
export function currentApiUrl(url: string | null | undefined): string {
  if (!url) {
    return url || '';
  }
  for (const root of SAVED_API_ROOTS) {
    if (url === root || url.startsWith(root + '/')) {
      return environment.MasterApi + url.slice(root.length);
    }
  }
  return url;
}
