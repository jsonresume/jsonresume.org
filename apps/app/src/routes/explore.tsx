import { pageHead, paths } from '@repo/site';
import { createRoute, redirect } from '@tanstack/react-router';
import { siteRoute } from './root';

/** Whether a search was asked for: ?q=, or ?search= from the old registry. */
const searched = (search: unknown) =>
  typeof search === 'object' &&
  search !== null &&
  ['q', 'search'].some((key) => {
    const value: unknown = Reflect.get(search, key);
    return value !== undefined && value !== '';
  });

/**
 * /explore. The server searches (?q=, ?page=) and renders this route with
 * the results as router context, so it is never prerendered.
 */
export const exploreRoute = createRoute({
  getParentRoute: () => siteRoute,
  path: paths.explore,
  loader: ({ context, location }) => {
    if (context.explore) return context.explore;
    throw redirect({ href: location.href, reloadDocument: true });
  },
  head: ({ loaderData, match }) =>
    pageHead({
      title: loaderData?.query
        ? `“${loaderData.query}” · Explore resumes`
        : 'Explore resumes',
      description: `Search ${
        loaderData ? loaderData.total.toLocaleString('en') : 'thousands of'
      } public resumes on JSON Resume by skill, role, place, name and employer.`,
      path: paths.explore,
      crumb: 'Explore',
      // Search results, and the old registry's ?search= (6,700 Bing fetches
      // of spam queries in two weeks), stay out of search engines.
      noindex: searched(match.search),
    }),
}).lazy(() => import('./explore.lazy').then((m) => m.Route));
