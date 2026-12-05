import { trendsSummary } from '@repo/hiring-trends/summary';
import { pageHead, paths } from '@repo/site';
import { createRoute, notFound, redirect } from '@tanstack/react-router';
import { siteRoute } from './root';

const reload = (href: string) => redirect({ href, reloadDocument: true });
const percent = (share: number) => `${Math.round(share * 100)}%`;

/**
 * /jobs/trends. The server reads the trends and renders this route with
 * them, so the page is never prerendered (see entry-server's livePaths).
 */
export const trendsRoute = createRoute({
  getParentRoute: () => siteRoute,
  path: paths.jobTrends,
  loader: ({ context, location }) => {
    if (context.hiringTrends) return context.hiringTrends;
    throw reload(location.href);
  },
  head: ({ loaderData: trends }) =>
    pageHead({
      title: 'Hacker News hiring trends',
      crumb: 'Trends',
      // The latest month in numbers, when there is one: what a search
      // result or a shared link shows.
      description:
        (trends && trendsSummary(trends).slice(0, 3).join(' ')) ||
        'Job posts, companies, remote work, pay and the skills asked for, month by month, from every Hacker News “Who is hiring?” post, read by AI. Updated hourly.',
      path: paths.jobTrends,
      parents: [{ name: 'Jobs', path: paths.jobs }],
      // The month's numbers and chart (server/trendsCard.ts).
      image: { path: '/_card/hiring/trends.png', width: 1200, height: 630 },
    }),
}).lazy(() => import('./trends.lazy').then((m) => m.TrendsRoute));

export const skillTrendRoute = createRoute({
  getParentRoute: () => siteRoute,
  path: '/jobs/trends/$skill',
  loader: ({ context, location }) => {
    if (context.skillTrend === null) throw notFound();
    if (context.skillTrend) return context.skillTrend;
    throw reload(location.href);
  },
  head: ({ loaderData: trend, params }) => {
    if (!trend) return {};
    const { current, pay } = trend;
    const paid = pay
      ? `, at a median stated $${Math.round(pay.median / 1000)}k a year`
      : '';
    return pageHead({
      title: `${trend.name} jobs on Hacker News: demand and pay`,
      crumb: trend.name,
      description: `${percent(
        current.share
      )} of Hacker News “Who is hiring?” posts ask for ${
        trend.name
      }${paid}. Its trend month by month, the skills asked for with it and who is hiring.`,
      path: paths.jobSkillTrend(params.skill),
      image: {
        path: `/_card/hiring/skills/${params.skill}.png`,
        width: 1200,
        height: 630,
      },
      parents: [
        { name: 'Jobs', path: paths.jobs },
        { name: 'Trends', path: paths.jobTrends },
      ],
    });
  },
}).lazy(() => import('./trends.lazy').then((m) => m.SkillTrendRoute));
