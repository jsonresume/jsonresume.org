// @vitest-environment node
// Renders through TanStack Router SSR, which needs a server environment.
import { describe, expect, it } from 'vitest';
import { createAppRenderer, livePaths, paths } from './entry-server';

const render = createAppRenderer({ routes: {} });
const page = async (path: string) => {
  const response = await render(new Request(`https://jsonresume.org${path}`));
  return { html: await response.text(), status: response.status };
};

describe('every page', () => {
  it('covers the old site', () => {
    for (const path of [
      '/',
      '/getting-started',
      '/schema',
      '/themes',
      '/projects',
      '/team',
      '/contributors',
      '/cli',
      '/ai',
      '/theme-development',
      '/job-description-schema',
      '/company-schema',
      '/media',
      '/blog',
      '/blog/first-official-release',
    ]) {
      expect(paths).toContain(path);
    }
  });

  // Account and dashboard pages stay out of search; the dashboard is an
  // empty shell until the browser loads the session.
  const isPrivate = (path: string) =>
    /^\/(signin|signup|dashboard|forgot-password|reset-password|oauth|jobs\/email|emails$)/.test(
      path
    );
  const isApp = (path: string) => path.startsWith('/dashboard');

  it.each(paths)(
    '%s renders with one h1, a title and a canonical link',
    async (path) => {
      const { html, status } = await page(path);
      expect(status).toBe(200);
      expect(html).toMatch(/<title>[^<]+<\/title>/);
      if (!isApp(path)) expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
      if (isPrivate(path)) {
        expect(html).toContain('<meta name="robots" content="noindex"/>');
        expect(html).not.toContain('rel="canonical"');
      } else {
        expect(html).toContain(
          `<link rel="canonical" href="https://jsonresume.org${path}"`
        );
      }
    }
  );

  // It renders every page in turn: seconds of work, more than the default 5s.
  it(
    'links only to pages and files that exist',
    { timeout: 60_000 },
    async () => {
      const { existsSync } = await import('node:fs');
      // Served by the server (server/schemaFiles.ts), not prerendered.
      const { SCHEMA_PATHS } = await import('@repo/content/spec');
      const served: ReadonlyArray<string> = SCHEMA_PATHS;
      const publicDir = new URL('../public', import.meta.url).pathname;
      const broken: string[] = [];
      for (const path of paths) {
        const { html } = await page(path);
        for (const [, href] of html.matchAll(/href="(\/[^"#?]*)/g)) {
          const target = href.replace(/\/$/, '') || '/';
          if (target.startsWith('/assets/') || target === '/favicon.svg')
            continue;
          // Resumes (/@name, its formats and timeline), jobs, Explore and the
          // API are served live, not prerendered.
          const ok =
            paths.includes(target) ||
            livePaths.includes(target) ||
            served.includes(target) ||
            target.startsWith('/api/') ||
            /^\/jobs(\/\d+)?$/.test(target) ||
            // A skill's, industry's, country's or month's trends, read live from the posts.
            /^\/jobs\/trends\/((industries|countries|months)\/)?[a-z0-9%.-]+$/.test(
              target
            ) ||
            /^\/@[a-z0-9-]+(\.[a-z]+|\/timeline)?$/.test(target) ||
            existsSync(publicDir + target);
          if (!ok) broken.push(`${path} -> ${href}`);
        }
      }
      expect(broken).toEqual([]);
    }
  );

  it('answers unknown pages and unknown posts with 404, noindex', async () => {
    for (const path of ['/nope', '/blog/no-such-post']) {
      const { html, status } = await page(path);
      expect(status).toBe(404);
      expect(html).toMatch(/^<!DOCTYPE html><html/i);
      expect(html).toContain('<h1');
      expect(html).toContain('Page not found');
      expect(html).toContain('content="noindex"');
    }
    // The pointer to /@name comes after hydration (NotFoundPage): the one
    // 404.html served for every missing page can't depend on the path.
    const { html } = await page('/nope');
    expect(html).not.toContain('Looking for @');
  });
});
