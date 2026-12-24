import { APP_BASE_HREF } from '@angular/common';
import { CommonEngine } from '@angular/ssr';
import compression from 'compression';
import express from 'express';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import AppServerModule from './src/main.server';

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
    "script-src 'self' 'unsafe-inline' https://accounts.google.com https://connect.facebook.net",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https://api.postnew.in https://api.imgbb.com https://accounts.google.com https://graph.facebook.com https://www.facebook.com https://connect.facebook.net",
    "frame-src https://accounts.google.com https://www.facebook.com https://web.facebook.com",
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

  // All regular routes use the Angular engine
  server.get('*', (req, res, next) => {
    const { protocol, originalUrl, baseUrl, headers } = req;

    commonEngine
      .render({
        bootstrap: AppServerModule,
        documentFilePath: indexHtml,
        url: `${protocol}://${headers.host}${originalUrl}`,
        publicPath: browserDistFolder,
        providers: [{ provide: APP_BASE_HREF, useValue: baseUrl }],
      })
      .then((html) => res.send(html))
      .catch((err) => next(err));
  });

  return server;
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
