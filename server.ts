import { APP_BASE_HREF } from '@angular/common';
import { CommonEngine } from '@angular/ssr';
import compression from 'compression';
import express from 'express';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import AppServerModule from './src/main.server';
import { REQUEST_LANGUAGE, REQUEST_STATE } from './src/app/common/i18n/i18n.service';
import { DEFAULT_LANGUAGE, HOME_STATE, wantedLanguage, wantedState } from './src/app/common/i18n/languages';
import { PAGE_STATUS, PageStatus } from './src/app/common/helpers/page-status';
import { ROBOTS, keptSitemap } from './src/app/common/helpers/sitemap';
import { environment } from './src/environments/environment';
import { safeReturnUrl } from './src/app/common/helpers/return-url.helper';

// The Express app is exported so that it can be used by serverless Functions.
export function app(): express.Express {
  const server = express();
  const serverDistFolder = dirname(fileURLToPath(import.meta.url));
  const browserDistFolder = resolve(serverDistFolder, '../browser');
  const indexHtml = join(serverDistFolder, 'index.server.html');

  const commonEngine = new CommonEngine();

  server.set('view engine', 'html');
  server.set('views', browserDistFolder);

  // Security headers for every page and file.
  // The content policy is report-only for now: the browser blocks nothing but
  // reports what it would block to the API (/api/v1/csp-report), so the list
  // below can be checked against real use before it is enforced.
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://accounts.google.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https://api.postnew.in https://api.imgbb.com https://accounts.google.com",
    "frame-src https://accounts.google.com",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
    'report-uri https://api.postnew.in/api/v1/csp-report',
  ].join('; ');
  server.use((req, res, next) => {
    res.setHeader('Content-Security-Policy-Report-Only', csp);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Strict-Transport-Security', 'max-age=15552000');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.removeHeader('X-Powered-By');
    next();
  });
  server.disable('x-powered-by');

  // For Google: what it may read, and every page and poster there is.
  const sitemap = keptSitemap(`${environment.GraphApi}/graphql`);
  server.get('/robots.txt', (req, res) => {
    res.type('text/plain').send(ROBOTS);
  });
  server.get('/sitemap.xml', compression(), (req, res) => {
    sitemap()
      .then((xml) => res.type('application/xml').send(xml))
      .catch((err) => {
        console.error('No sitemap:', err);
        res.status(503).set('Retry-After', '600').type('text/plain').send('Try again later.');
      });
  });

  // Scripts, styles and SVGs go out compressed (about a quarter of their size).
  // nginx only compresses the pages themselves.
  server.get('*.*', compression());

  // Serve static files from /browser without appending a trailing slash
  server.get('*.*', express.static(browserDistFolder, {
    maxAge: '1y',
    redirect: false // Prevents redirecting to trailing slash versions of static files
  }));

  // Middleware to handle removing trailing slashes and redirecting
  server.use((req, res, next) => {
    if (req.url.length > 1 && req.url.endsWith('/')) {
      // Redirect if URL ends with a trailing slash
      const newUrl = req.url.slice(0, -1);
      res.redirect(301, newUrl);
    } else {
      next();
    }
  });

  // The poster list and the About page. The build also makes a fixed copy of
  // these pages, with the posters of that day; giving the engine the document's text instead of its
  // path makes it skip that copy and ask the API.
  const document = readFileSync(indexHtml, 'utf8');
  const renderLive = (url: string, reader: Reader): Promise<Page> => {
    const status: PageStatus = { code: 200 };
    return commonEngine.render({
      bootstrap: AppServerModule,
      document,
      url: `https://www.postnew.in${url}`,
      publicPath: browserDistFolder,
      providers: [
        { provide: APP_BASE_HREF, useValue: '' },
        { provide: REQUEST_LANGUAGE, useValue: reader.lang },
        { provide: REQUEST_STATE, useValue: reader.state },
        { provide: PAGE_STATUS, useValue: status },
      ],
    }).then((html) => ({ html, code: status.code }));
  };
  const keptPage = keepPages(renderLive, (html) => /latest-first-page|about-posters/.test(html));
  // The list's earlier address: shared links and Google's go to the front page, with their filters.
  server.get('/latest', (req, res) => {
    const from = req.originalUrl.indexOf('?');
    res.redirect(301, from < 0 ? '/' : `/${req.originalUrl.slice(from)}`);
  });
  server.get('/', (req, res, next) => {
    const { search, category, sortBy, page, limit } = req.query;
    const wanted = new URLSearchParams();
    if (typeof category === 'string' && /^\d{1,6}$/.test(category)) wanted.set('category', category);
    if (sortBy === 'download_counter') wanted.set('sortBy', sortBy);
    const searched = typeof search === 'string' ? search.trim().slice(0, 100) : '';
    if (searched) wanted.set('search', searched);
    // Beside a limit it is an old link's page, of another size.
    if (typeof page === 'string' && /^[1-9]\d{0,3}$/.test(page) && page !== '1' && !limit) wanted.set('page', page);
    const url = wanted.size ? `/?${wanted}` : '/';
    const reader = readerOf(req, res);
    // Searches are all different, so only the other lists are kept.
    (searched ? renderLive(url, reader) : keptPage(url, reader)).then(({ html, code }) => res.status(code).send(html)).catch(next);
  });
  server.get('/about-us', (req, res, next) => {
    keptPage('/about-us', readerOf(req, res)).then(({ html, code }) => res.status(code).send(html)).catch(next);
  });

  // Someone already signed in skips the sign-in screen, instead of seeing it
  // until the page's script runs. The `user` cookie only holds their details;
  // if the session behind it has ended, the page itself removes the cookie and
  // opens the sign-in screen.
  server.get(
    ['/authentication', '/authentication/login', '/authentication/register', '/authentication/forgot-password'],
    (req, res, next) => {
      res.setHeader('Cache-Control', 'no-store');
      const user = signedInUser(req.headers.cookie);
      if (!user?.id || !user.email_verified) return next();
      res.redirect(302, safeReturnUrl(req.query['returnUrl']));
    }
  );

  // All regular routes use the Angular engine
  server.get('*', (req, res, next) => {
    const { protocol, originalUrl, baseUrl, headers } = req;
    const reader = readerOf(req, res);
    const status: PageStatus = { code: 200 };

    commonEngine
      .render({
        bootstrap: AppServerModule,
        // The build's fixed copies of pages are in English, for Gujarat; given the document itself, the engine skips them.
        ...(reader.lang === DEFAULT_LANGUAGE && reader.state === HOME_STATE ? { documentFilePath: indexHtml } : { document }),
        url: `${protocol}://${headers.host}${originalUrl}`,
        publicPath: browserDistFolder,
        providers: [
          { provide: APP_BASE_HREF, useValue: baseUrl },
          { provide: REQUEST_LANGUAGE, useValue: reader.lang },
          { provide: REQUEST_STATE, useValue: reader.state },
          { provide: PAGE_STATUS, useValue: status },
        ],
      })
      .then((html) => res.status(status.code).send(html))
      .catch((err) => next(err));
  });

  return server;
}

/** A finished page and its HTTP status. */
interface Page {
  html: string;
  code: number;
}

/** Whom a page is made for: their language, and the state whose posters they see. */
interface Reader {
  lang: string;
  state: string;
}

/** Reads it from the request. The same address then has several answers, so caches must look at the cookie. */
function readerOf(req: express.Request, res: express.Response): Reader {
  res.vary('Cookie');
  return { lang: wantedLanguage(req.headers.cookie, req.query['lang']), state: wantedState(req.headers.cookie) };
}

/** The signed-in user's details from the page's `user` cookie, if there are any. */
function signedInUser(cookies = ''): { id?: string; email_verified?: boolean } | null {
  const value = /(?:^|;\s*)user=([^;]*)/.exec(cookies)?.[1];
  if (!value) return null;
  try {
    return JSON.parse(decodeURIComponent(value));
  } catch {
    return null;
  }
}

/**
 * Keeps finished pages for a minute. After that a visitor still gets the kept
 * page at once while a new one is made; after ten minutes they wait for it.
 * Pages made while the API didn't answer (not `complete`) aren't kept.
 */
function keepPages(render: (url: string, reader: Reader) => Promise<Page>, complete: (html: string) => boolean) {
  const FRESH_MS = 60 * 1000;
  const USABLE_MS = 10 * 60 * 1000;
  const pages = new Map<string, { at: number; page: Page }>();
  const making = new Map<string, Promise<Page>>();
  const keyOf = (url: string, { lang, state }: Reader) => `${lang} ${state} ${url}`;

  const make = (url: string, reader: Reader): Promise<Page> => {
    const key = keyOf(url, reader);
    let page = making.get(key);
    if (!page) {
      page = render(url, reader)
        .then((made) => {
          if (complete(made.html)) {
            if (pages.size >= 50) pages.clear();
            pages.set(key, { at: Date.now(), page: made });
          }
          return made;
        })
        .finally(() => making.delete(key));
      making.set(key, page);
    }
    return page;
  };

  return async (url: string, reader: Reader): Promise<Page> => {
    const kept = pages.get(keyOf(url, reader));
    const age = kept ? Date.now() - kept.at : Infinity;
    if (!kept || age > USABLE_MS) return make(url, reader);
    if (age > FRESH_MS) make(url, reader).catch((err) => console.error(`Page ${url}:`, err));
    return kept.page;
  };
}

function run(): void {
  const port = process.env['PORT'] || 4000;

  // Start up the Node server
  const server = app();
  server.listen(port, () => {
    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

run();
