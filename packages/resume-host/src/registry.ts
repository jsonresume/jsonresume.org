import { parseHandle } from '@repo/profiles';

const SITE = 'https://jsonresume.org';

/** registry.jsonresume.org pages with a direct counterpart here. */
const COUNTERPARTS: Record<string, string> = {
  login: '/signin',
  signup: '/signup',
  editor: '/dashboard/editor',
  settings: '/dashboard/settings',
  docs: '/docs',
  jobs: '/jobs',
  'my-jobs': '/dashboard/jobs',
  'api-keys': '/dashboard/settings',
  pathways: '/dashboard/pathways',
  explore: '/explore',
  explore2: '/explore',
  privacy: '/privacy',
  terms: '/terms',
};

/** The registry's own pages, which are not usernames. */
const FEATURES = new Set([
  'api',
  'api-keys',
  'auth',
  'explore',
  'explore2',
  'job-similarity',
  'jobs',
  'my-jobs',
  'pathways',
  'privacy',
  'terms',
  'similarity',
  'style-guide',
  'debug',
  'resumes',
  'candidates',
  '_next',
]);

/** The registry's /api endpoints (pages/api), which are not usernames. */
const API_ROUTES = new Set([
  'candidates',
  'export',
  'interview',
  'jobs',
  'jobs-graph',
  'letter',
  'relevant-jobs',
  'schema',
  'suggestions',
  'suggestions-beta',
  'theme',
  'themes',
  'openAIStream',
]);

/**
 * The registry's pages under a username (/{user}/ats) and where they live
 * now: the person's own tools in the dashboard, the timeline by the resume.
 */
const USER_PAGES: Record<string, (username: string) => string> = {
  dashboard: () => '/dashboard',
  ats: () => '/dashboard/editor?panel=check',
  jobs: () => '/dashboard/jobs',
  'jobs-graph': () => '/dashboard/pathways?tab=directions',
  decisions: () => '/dashboard/pathways?tab=swipe',
  letter: () => '/dashboard/pathways',
  interview: () => '/dashboard/pathways',
  suggestions: () => '/dashboard/pathways',
  timeline: (username) => `/@${username}/timeline`,
  json: (username) => `/@${username}.json`,
};

/**
 * Files every site has at its root, asked for by browsers and crawlers;
 * as resumes they'd go to /@robots.txt, which is no one.
 */
const SITE_FILES = new Set([
  'robots.txt',
  'sitemap.xml',
  'favicon.ico',
  'favicon.png',
  'favicon.svg',
  'apple-touch-icon.png',
  'apple-touch-icon-precomposed.png',
]);

/**
 * This site's own sections, asked for on the registry's host (crawlers and
 * old links: /themes, /blog/...): the same path here, not /@themes, which
 * is no one. No account holds any of these names.
 */
const SITE_PAGES = new Set([
  'apps',
  'blog',
  'cli',
  'company-schema',
  'contributors',
  'examples',
  'getting-started',
  'guides',
  'job-description-schema',
  'mcp',
  'projects',
  'schema',
  'spec',
  'start',
  'team',
  'theme-development',
  'themes',
]);

/** Formats the registry served that are pages here: the theme. */
const PAGE_FORMATS = new Set(['html', 'template']);

/**
 * Where an old registry.jsonresume.org URL lives now, on jsonresume.org.
 * Resumes (/thomasdavis, /thomasdavis.json?theme=x, /api/thomasdavis)
 * move to /@thomasdavis with their format and query; pages with a
 * counterpart go to it; everything else, the registry's features that
 * haven't moved yet, goes to /registry, which says what's coming.
 */
export function registryRedirect(url: URL): string {
  const segments = url.pathname.split('/').filter(Boolean);
  const [first, second, ...rest] = segments;
  if (!first) return `${SITE}/registry`;
  if (SITE_FILES.has(first) && second === undefined) return `${SITE}/${first}`;
  if (SITE_PAGES.has(first)) return `${SITE}${url.pathname}${url.search}`;
  // The jobs CLI's API is here now, at the same paths.
  if (first === 'api' && second === 'v1')
    return `${SITE}${url.pathname}${url.search}`;
  // Registry job pages were keyed by the Hacker News item id, as here.
  if (first === 'jobs' && second && /^\d+$/.test(second) && rest.length === 0)
    return `${SITE}/jobs/${second}`;
  const userPage = second && rest.length === 0 ? USER_PAGES[second] : undefined;
  const owner = parseHandle(`@${first}`);
  if (userPage && owner && !FEATURES.has(first) && first !== 'api')
    return `${SITE}${userPage(owner.username)}`;
  const counterpart = COUNTERPARTS[first];
  if (counterpart)
    return `${SITE}${counterpart}${counterpart === '/docs' ? '' : url.search}`;

  // The registry's API answered /api/{username}(.ext) like the resume page.
  const apiResume =
    second !== undefined &&
    rest.length === 0 &&
    !API_ROUTES.has(second.split('.')[0] ?? '');
  const resumeSegment =
    first === 'api'
      ? apiResume
        ? second
        : undefined
      : second
      ? undefined
      : first;
  if (resumeSegment && (first === 'api' || !FEATURES.has(first))) {
    const handle = parseHandle(`@${resumeSegment.replace(/^%40/i, '')}`);
    if (handle) {
      const ext = PAGE_FORMATS.has(handle.extension)
        ? ''
        : `.${handle.extension}`;
      return `${SITE}/@${handle.username}${ext}${url.search}`;
    }
  }
  return `${SITE}/registry`;
}
