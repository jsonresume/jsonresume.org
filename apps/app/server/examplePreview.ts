import { loadExample } from '@repo/content/documents';
import { renderTheme, ResumeDocument } from '@repo/resume-themes';
import { Effect, Option, Schema } from 'effect';

/** The Hono path pattern for an example resume shown in a theme. */
export const examplePreviewPath = '/examples/:slug/in/:theme';

const decode = Schema.decodeUnknownOption(ResumeDocument);
const PATH = /^\/examples\/([a-z0-9-]+)\/in\/([a-z0-9-]+)$/;

/**
 * /examples/<slug>/in/<theme>: an example resume rendered by a theme, for
 * the example page's "See it in a theme" frame. Not a page of its own, so
 * kept out of search; an unknown example or theme is a plain 404, and a
 * theme that fails is a 404 too (the frame then shows its screenshot).
 */
export const examplePreview = async (
  request: Request
): Promise<Response | undefined> => {
  const match = PATH.exec(new URL(request.url).pathname);
  if (!match?.[1] || !match[2]) return undefined;
  const [, slug, theme] = match;
  const example = await loadExample(slug);
  const resume = example ? decode(example.resume) : Option.none();
  if (Option.isNone(resume)) return new Response('Not found', { status: 404 });
  const html = await Effect.runPromise(
    renderTheme(theme, resume.value).pipe(
      Effect.map((page): string | undefined => page),
      Effect.orElseSucceed(() => undefined)
    )
  );
  if (html === undefined) return new Response('Not found', { status: 404 });
  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      // Examples and themes change only with a deploy.
      'cache-control': 'public, max-age=3600',
      'x-robots-tag': 'noindex',
    },
  });
};
