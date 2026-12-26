import { DEFAULT_LANGUAGE, LANGUAGES } from '../i18n/languages';

const SITE = 'https://www.postnew.in';
const PAGES = ['/latest', '/about-us', '/privacy-policy', '/data-deletion-instructions'];
const KEEP_MS = 60 * 60 * 1000;
/** The most the API gives at a time. */
const AT_A_TIME = 100;
/** A sitemap holds at most 50,000 addresses; each poster has one per language. */
const MOST_POSTERS = 15000;

export interface ListedPoster {
  id: string;
  created_at?: string | null;
}

export const ROBOTS = `User-agent: *\nDisallow:\n\nSitemap: ${SITE}/sitemap.xml\n`;

/** The address of a page in each language, as the pages themselves name them. */
export function addressIn(url: string, lang: string): string {
  return lang === DEFAULT_LANGUAGE ? url : `${url}${url.includes('?') ? '&' : '?'}lang=${lang}`;
}

export function sitemapXml(posters: ListedPoster[]): string {
  const entry = (path: string, day = '') => {
    const url = SITE + path;
    const others =
      LANGUAGES.map(({ code }) => `<xhtml:link rel="alternate" hreflang="${code}" href="${addressIn(url, code)}"/>`).join('') +
      `<xhtml:link rel="alternate" hreflang="x-default" href="${url}"/>`;
    const changed = day ? `<lastmod>${day}</lastmod>` : '';
    return LANGUAGES.map(({ code }) => `<url><loc>${addressIn(url, code)}</loc>${changed}${others}</url>\n`).join('');
  };
  // updated_at also moves with every download, so the day a poster was added is the honest date.
  const dayOf = (at?: string | null) => {
    const date = new Date(/^\d+$/.test(at || '') ? Number(at) : at || NaN);
    return isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
  };
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    PAGES.map((path) => entry(path)).join('') +
    posters.map((p) => entry(`/poster/${encodeURIComponent(p.id)}`, dayOf(p.created_at))).join('') +
    '</urlset>\n'
  );
}

/** Every poster that visitors can find in the list. */
async function listedPosters(graphqlUrl: string): Promise<ListedPoster[]> {
  const posters: ListedPoster[] = [];
  for (let page = 1; posters.length < MOST_POSTERS; page++) {
    const answer = await fetch(graphqlUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        query: `query Sitemap($page: Int!, $limit: Int) {
          getAllPosts(page: $page, limit: $limit, published: true, info_show: true, sortBy: "created_at", order: "desc") {
            posts { id created_at }
            pagination { totalPages }
          }
        }`,
        variables: { page, limit: AT_A_TIME },
      }),
      signal: AbortSignal.timeout(10000),
    });
    const list = (await answer.json())?.data?.getAllPosts;
    if (!list) throw new Error(`The poster list answered ${answer.status}`);
    posters.push(...list.posts);
    if (page >= list.pagination.totalPages || !list.posts.length) break;
  }
  return posters;
}

/** Makes the sitemap once an hour. If the API doesn't answer, the last one is used. */
export function keptSitemap(graphqlUrl: string): () => Promise<string> {
  let kept: { at: number; xml: string } | undefined;
  let making: Promise<string> | undefined;
  return async () => {
    if (kept && Date.now() - kept.at < KEEP_MS) return kept.xml;
    making ??= listedPosters(graphqlUrl)
      .then((posters) => {
        kept = { at: Date.now(), xml: sitemapXml(posters) };
        return kept.xml;
      })
      .finally(() => (making = undefined));
    try {
      return await making;
    } catch (err) {
      if (!kept) throw err;
      console.error('Sitemap not renewed:', err);
      return kept.xml;
    }
  };
}
