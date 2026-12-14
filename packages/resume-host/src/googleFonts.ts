/**
 * Most themes (58 of 73 rendering the sample on 2026-12-14) load fonts from
 * Google Fonts: a stylesheet from fonts.googleapis.com, then font files from
 * fonts.gstatic.com. That is two more connections before the text shows, and
 * Google told who reads each resume. Served pages get both from this site:
 * the stylesheet as Google writes it for a current browser (woff2, split by
 * script), its font URLs pointed at /_cdn/fonts.gstatic.com, which serves
 * those versioned files like any pinned library file (cdn.ts). PDFs keep
 * Google's URLs.
 */
export const GOOGLE_CSS_HOST = 'fonts.googleapis.com';

/** A versioned font file, as Google's stylesheets name them. */
export const GSTATIC_FILE = /^s\/[a-z0-9]+\/v\d+\/[\w-]+\.(?:woff2|woff|ttf)$/;

const SHEET_PATH = /^css2?$/;
const QUERY = /^[\w+:,;@=&.%|~-]{1,512}$/;
const SHEET_URL =
  /(?:https?:)?\/\/fonts\.googleapis\.com\/(css2?)\?([^"'()\s<>]+)/g;
const FONT_URL = /https:\/\/fonts\.gstatic\.com\/([\w./-]+)/g;

/** Google writes woff2 with unicode-range only for browsers it knows. */
const BROWSER =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const MAX_BYTES = 256 * 1024;
const MAX_SHEETS = 256;
const TIMEOUT_MS = 10_000;

/** Google Fonts stylesheet URLs in a page's tags, pointed at /_cdn. */
export const localizeGoogleFonts = (text: string) =>
  text.replace(SHEET_URL, (match, path: string, query: string) =>
    QUERY.test(query.replace(/&amp;/g, '&'))
      ? `/_cdn/${GOOGLE_CSS_HOST}/${path}?${query}`
      : match
  );

/** A preconnect or dns-prefetch hint to Google Fonts: a connection to Google. */
export const isGooglePreconnect = (tag: string) =>
  /^<link\b/i.test(tag) &&
  /\brel\s*=\s*["']?(?:preconnect|dns-prefetch)\b/i.test(tag) &&
  /\/\/fonts\.(?:googleapis|gstatic)\.com/i.test(tag);

/** A stylesheet's font files pointed at /_cdn, when they are versioned. */
export const localizeFontFiles = (css: string) =>
  css.replace(FONT_URL, (match, path: string) =>
    GSTATIC_FILE.test(path) ? `/_cdn/fonts.gstatic.com/${path}` : match
  );

const sheets = new Map<string, string>();
const inFlight = new Map<string, Promise<string | undefined>>();

const download = async (source: string) => {
  try {
    const res = await fetch(source, {
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'user-agent': BROWSER },
    });
    const type = res.headers.get('content-type') ?? '';
    if (!res.ok || !type.startsWith('text/css')) return undefined;
    const css = await res.text();
    return css.length > MAX_BYTES ? undefined : localizeFontFiles(css);
  } catch {
    return undefined;
  }
};

const sheetFor = (source: string) => {
  const kept = sheets.get(source);
  if (kept !== undefined) return Promise.resolve(kept);
  const pending = inFlight.get(source);
  if (pending) return pending;
  const job = download(source)
    .then((css) => {
      if (css !== undefined && sheets.size < MAX_SHEETS)
        sheets.set(source, css);
      return css;
    })
    .finally(() => inFlight.delete(source));
  inFlight.set(source, job);
  return job;
};

/**
 * GET /_cdn/fonts.googleapis.com/css2?family=…: Google's stylesheet for a
 * current browser, fetched once per process. Undefined for anything else;
 * a redirect to Google when Google won't give it to us.
 */
export const googleFontsSheet = async (
  path: string,
  search: string
): Promise<Response | undefined> => {
  const query = search.slice(1);
  if (!SHEET_PATH.test(path) || !QUERY.test(query)) return undefined;
  const source = `https://${GOOGLE_CSS_HOST}/${path}?${query}`;
  const css = await sheetFor(source);
  if (css === undefined) return Response.redirect(source, 302);
  return new Response(css, {
    headers: {
      'content-type': 'text/css; charset=utf-8',
      // Google keeps its own for a day: the files it names are versioned.
      'cache-control': 'public, max-age=86400',
      'access-control-allow-origin': '*',
      'x-content-type-options': 'nosniff',
    },
  });
};
