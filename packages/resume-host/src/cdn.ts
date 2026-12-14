import { externalizeFonts, themeFont, themeFontPath } from './fonts';
import {
  GOOGLE_CSS_HOST,
  GSTATIC_FILE,
  googleFontsSheet,
  isGooglePreconnect,
  localizeGoogleFonts,
} from './googleFonts';
import { webFontLinks } from './webFontLoader';

/**
 * A dozen themes (elegant, kendall, flat, jacrys, tan-responsive, ...) load
 * Bootstrap, Font Awesome, Octicons or jQuery from public CDNs. Each CDN is
 * one more connection before the page can paint (elegant's first paint went
 * from ~800ms to ~330ms without them on a slow phone connection) and one more
 * company told who reads the resume. Served pages load the same files, byte
 * for byte, from /_cdn/<host>/<path> instead; PDFs keep the original URLs.
 *
 * Only pinned versions of known libraries are served, so a copy never goes
 * stale. Google Fonts come the same way (googleFonts.ts). A file the CDN
 * won't give us is answered with a redirect to it, so a page is never worse
 * off than before.
 */
export const cdnAssetPath = '/_cdn/*';

const ALLOWED: Readonly<Record<string, RegExp>> = {
  'maxcdn.bootstrapcdn.com': /^(?:bootstrap|font-awesome)\/\d+\.\d+\.\d+\//,
  'cdnjs.cloudflare.com':
    /^ajax\/libs\/(?:twitter-bootstrap|font-awesome|octicons|jquery)\/\d+\.\d+\.\d+\//,
  'ajax.googleapis.com': /^ajax\/libs\/jquery\/\d+\.\d+\.\d+\//,
  'unpkg.com': /^jsonresume-theme-elegant@\d+\.\d+\.\d+\/assets\//,
  'use.fontawesome.com': /^releases\/v\d+\.\d+\.\d+\//,
  'fonts.gstatic.com': GSTATIC_FILE,
};

const TYPES: Readonly<Record<string, string>> = {
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  woff2: 'font/woff2',
  woff: 'font/woff',
  ttf: 'font/ttf',
  otf: 'font/otf',
  eot: 'application/vnd.ms-fontobject',
};

const SAFE_PATH = /^[\w@.\-/]+$/;
const MAX_BYTES = 2 * 1024 * 1024;
/** What the kept files may add up to: fonts are many and small. */
const MAX_KEPT_BYTES = 64 * 1024 * 1024;
const TIMEOUT_MS = 10_000;

/** The file's type when host and path are a pinned library file we serve. */
const allowed = (host: string, path: string): string | undefined => {
  if (!Object.hasOwn(ALLOWED, host)) return undefined;
  if (!SAFE_PATH.test(path) || path.includes('..')) return undefined;
  if (!ALLOWED[host]?.test(path)) return undefined;
  return TYPES[path.split('.').pop()?.toLowerCase() ?? ''];
};

const HOSTS = Object.keys(ALLOWED)
  .map((h) => h.replace(/\./g, '\\.'))
  .join('|');
const CDN_URL = new RegExp(`(?:https?:)?//(${HOSTS})/([\\w@.\\-/]+)`, 'g');

const local = (text: string) =>
  isGooglePreconnect(text)
    ? ''
    : localizeGoogleFonts(
        text.replace(CDN_URL, (match, host: string, path: string) =>
          allowed(host, path) ? `/_cdn/${host}/${path}` : match
        )
      );

/**
 * The page with its library files pointed at /_cdn. Only <link> and
 * <script> tags and <style> blocks change: links in the resume stay put.
 */
export const localizeCdnAssets = (html: string) =>
  html.replace(
    /<(?:link|script)\b[^>]*>|<style\b[^>]*>[\s\S]*?<\/style>/gi,
    local
  );

/** What a served page gets: its fonts and library files from this site. */
export const servedAssets = (html: string) =>
  localizeCdnAssets(externalizeFonts(webFontLinks(html)));

const files = new Map<string, Uint8Array<ArrayBuffer>>();
let keptBytes = 0;
const inFlight = new Map<
  string,
  Promise<Uint8Array<ArrayBuffer> | undefined>
>();

const download = async (source: string) => {
  try {
    const res = await fetch(source, {
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'user-agent': 'jsonresume.org (+https://jsonresume.org)' },
    });
    if (!res.ok) return undefined;
    const body = new Uint8Array(await res.arrayBuffer());
    return body.byteLength > MAX_BYTES ? undefined : body;
  } catch {
    return undefined;
  }
};

const fileFor = (key: string, source: string) => {
  const kept = files.get(key);
  if (kept) return Promise.resolve(kept);
  const pending = inFlight.get(key);
  if (pending) return pending;
  const job = download(source)
    .then((body) => {
      if (body && keptBytes + body.byteLength <= MAX_KEPT_BYTES) {
        files.set(key, body);
        keptBytes += body.byteLength;
      }
      return body;
    })
    .finally(() => inFlight.delete(key));
  inFlight.set(key, job);
  return job;
};

/** GET /_cdn/<host>/<path>: a pinned library file, from memory once fetched. */
export const cdnAsset = async (
  request: Request
): Promise<Response | undefined> => {
  const url = new URL(request.url);
  const rest = url.pathname.slice('/_cdn/'.length);
  const slash = rest.indexOf('/');
  const host = rest.slice(0, slash);
  const path = rest.slice(slash + 1);
  if (host === GOOGLE_CSS_HOST) return googleFontsSheet(path, url.search);
  const type = slash > 0 ? allowed(host, path) : undefined;
  if (!type) return undefined;
  const source = `https://${host}/${path}`;
  const body = await fileFor(`${host}/${path}`, source);
  if (!body) return Response.redirect(`${source}${url.search}`, 302);
  return new Response(body, {
    headers: {
      'content-type': type,
      // Pinned versions never change.
      'cache-control': 'public, max-age=31536000, immutable',
      'access-control-allow-origin': '*',
      'x-content-type-options': 'nosniff',
    },
  });
};

/** The files a served resume page loads from this site, as routes. */
export const resumeAssetRoutes = [
  { path: themeFontPath, fetch: themeFont },
  { path: cdnAssetPath, fetch: cdnAsset },
];
