import { handlePath, parseHandle, resumeFormats } from '@repo/profiles';
import { asJsonResume, formatResume } from '@repo/resume-formats';
import {
  DEFAULT_THEME,
  isTheme,
  renderTheme,
  ResumeDocument,
  themeSlug,
  themeSlugs,
} from '@repo/resume-themes';
import { withTracking } from '@repo/analytics';
import { Effect, Random, Schema } from 'effect';
import { externalizeFonts } from './fonts';
import { withResumeLanguage } from './lang';
import { headers, lookup, problem, redirect, respond } from './outcome';
import { docxResponse, pdfResponse, qrResponse } from './print';
import { withCanonicalLink, withProfileHead } from './seo';

const decodeDocument = Schema.decodeUnknownOption(ResumeDocument);

/** /@name/<slug>(.ext): a variant (not /@name/timeline, its own page). */
const variantPath = (pathname: string) => {
  const m = /^\/(?:%40|@)([^/.]+)\/([a-z0-9][a-z0-9-]*)(\.[a-z0-9]+)?$/i.exec(
    pathname
  );
  if (!m || m[2]?.toLowerCase() === 'timeline') return undefined;
  return { handle: `@${m[1]}${m[3] ?? ''}`, variant: m[2] };
};

/** /@name.pdf → /@name/slug.pdf. */
const withVariant = (handle: string, variant: string) =>
  handle.replace(/^(\/@[^/.]+)(\..+)?$/, `$1/${variant}$2`);
const decodeMeta = Schema.decodeUnknownOption(
  Schema.Struct({ meta: Schema.Struct({ theme: Schema.String }) })
);
const metaTheme = (doc: ResumeDocument) => {
  const meta = decodeMeta(doc);
  return meta._tag === 'Some' ? meta.value.meta.theme : undefined;
};

/**
 * Serve `/@name` (a themed page), `/@name.pdf` (that page printed), `/@name.qr`
 * (a QR code to it), `/@name.docx` (a Word document) or
 * `/@name.json|yaml|txt|md|rendercv`. Undefined when the path is not a
 * handle, so the caller serves it as any other page.
 * Theme: ?theme=, then the resume's meta.theme, then elegant; ?theme=random
 * redirects to a random one. Paper (PDF and Word): ?paper=a4|letter, else
 * the owner's country's. ?fit=1 fits a PDF slightly over a page onto one.
 * Other gist files with ?gistname=. `owner`: the signed-in owner is asking,
 * who sees their page before it is published.
 */
export const resumeOutcome = Effect.fn('resumeOutcome')(function* (
  url: URL,
  options: { owner?: boolean } = {}
) {
  const path = variantPath(url.pathname) ?? {
    handle: url.pathname.slice(1).replace(/^%40/i, '@'),
    variant: undefined,
  };
  const handle = parseHandle(path.handle);
  if (!handle) return undefined;
  const { username, format } = handle;
  const { variant } = path;
  if (!handle.canonical || (variant && variant !== variant.toLowerCase()))
    return redirect(url.pathname.toLowerCase() + url.search, 301);
  // A person follows these links; programs read the other formats.
  const page =
    format === 'html' ||
    format === 'pdf' ||
    format === 'docx' ||
    format === undefined;
  if (!format)
    return problem(
      { kind: 'unknown-format', username, extension: handle.extension },
      page
    );

  const query = url.searchParams.get('theme')?.toLowerCase();
  if (page && query === 'random') {
    const next = new URL(url);
    next.searchParams.set(
      'theme',
      yield* Random.choice(themeSlugs).pipe(
        Effect.orElseSucceed(() => DEFAULT_THEME)
      )
    );
    return redirect(next.pathname + next.search, 302);
  }
  // A theme since removed in the address is nearly always an old link the
  // owner shared (?theme=kwan on a CV): their visitors want the resume, so
  // it opens without the theme, in the owner's own.
  if (page && query && !isTheme(themeSlug(query))) {
    const next = new URL(url);
    next.searchParams.delete('theme');
    return redirect(next.pathname + next.search, 302);
  }

  const file = url.searchParams.get('gistname') ?? undefined;
  const resolved = yield* lookup(username, file, page, variant, options.owner);
  if (resolved._tag === 'Moved') {
    const to = handlePath(resolved.username, format);
    return redirect(
      (variant ? withVariant(to, variant) : to) + url.search,
      301
    );
  }
  // /@name/json, a format written as a page: /@name.json, if no such variant.
  const asFormat = resumeFormats.find((f) => f === variant);
  if (
    asFormat &&
    format === 'html' &&
    resolved._tag === 'Problem' &&
    resolved.problem.kind === 'no-variant'
  )
    return redirect(handlePath(username, asFormat) + url.search, 301);
  if (resolved._tag !== 'Resume') return resolved;

  const doc = decodeDocument(asJsonResume(resolved.resume)); // Reactive Resume too
  if (doc._tag === 'None' || Array.isArray(resolved.resume)) {
    const message = 'expected an object';
    return problem(
      { kind: 'not-object', username, file: file ?? 'resume.json', message },
      page
    );
  }
  // Files point search engines at the page (see withCanonicalLink).
  const asFile = (response: Response) => withCanonicalLink(response, username);
  if (format === 'qr') return respond(asFile(yield* qrResponse(username)));
  // A download like .json, counted the same way (so is .pdf, below).
  if (format === 'docx')
    return respond(
      asFile(
        yield* docxResponse(username, doc.value, url.searchParams.get('paper'))
      ),
      { username, format }
    );
  if (format !== 'html' && format !== 'pdf') {
    const { body, contentType } = formatResume(format, doc.value);
    return respond(
      asFile(new Response(body, { headers: headers(contentType) })),
      // Analytics counts the formats people read; RenderCV is for a tool.
      format === 'rendercv' ? undefined : { username, format }
    );
  }

  // The address's theme (known to exist, see above), else the owner's
  // meta.theme: often one since removed, so then the default theme.
  const written = query ?? metaTheme(doc.value);
  const slug = written ? themeSlug(written) : DEFAULT_THEME;
  const theme = isTheme(slug) ? slug : DEFAULT_THEME;
  return yield* renderTheme(theme, doc.value).pipe(
    Effect.map((html) => withResumeLanguage(html, doc.value)),
    Effect.flatMap((html) =>
      format === 'pdf'
        ? pdfResponse(html, username, doc.value, url.searchParams).pipe(
            Effect.map(asFile)
          )
        : Effect.succeed(
            // Every themed page reports its views (see @repo/analytics),
            // and says what it is to search engines and link previews.
            new Response(
              withTracking(
                withProfileHead(externalizeFonts(html), username, doc.value),
                username,
                theme
              ),
              { headers: headers('text/html; charset=utf-8') }
            )
          )
    ),
    Effect.map((r) =>
      respond(r, format === 'pdf' ? { username, format } : undefined)
    ),
    Effect.catchTags({
      PdfFailed: (e) =>
        Effect.as(
          Effect.logWarning('pdf failed', {
            theme,
            username,
            message: e.message,
          }),
          problem({ kind: 'pdf-failed', username, theme }, true)
        ),
      ThemeNotFound: () =>
        Effect.succeed(
          problem({ kind: 'theme-missing', username, theme }, true)
        ),
      ThemeFailed: (e) =>
        Effect.as(
          Effect.logWarning('theme failed', {
            theme,
            username,
            message: e.message,
            at: e.at,
          }),
          problem({ kind: 'theme-failed', username, theme }, true)
        ),
    })
  );
});
