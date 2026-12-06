import { dataset, pageHead, paths } from '@repo/site';
import { createRoute, notFound, redirect } from '@tanstack/react-router';
import { siteRoute } from './root';

const reload = (href: string) => redirect({ href, reloadDocument: true });
const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' '
  );
const monthName = (month: string) =>
  `${MONTHS[Number(month.slice(5, 7)) - 1] ?? ''} ${month.slice(0, 4)}`;

/**
 * /jobs/trends/months/:month: one month's "Who is hiring?" thread. The
 * server reads it and renders this route with it, never prerendered.
 */
export const monthTrendRoute = createRoute({
  getParentRoute: () => siteRoute,
  path: '/jobs/trends/months/$month',
  loader: ({ context, location }) => {
    if (context.hiringMonth === null) throw notFound();
    if (context.hiringMonth) return context.hiringMonth;
    throw reload(location.href);
  },
  head: ({ loaderData: m }) => {
    if (!m) return {};
    const name = monthName(m.month);
    const path = paths.jobMonthTrend(m.month);
    const top = m.skills
      .slice(0, 3)
      .map((k) => k.name)
      .join(', ');
    return pageHead({
      title: `Hacker News “Who is hiring?” ${name}`,
      crumb: name,
      description: `${m.figures.posts} job posts from ${
        m.figures.companies
      } companies in Hacker News “Who is hiring?” for ${name}${
        m.day === null ? '' : ' so far'
      }${
        top ? `, most often asking for ${top}` : ''
      }. Every company that posted, remote work, pay and the skills asked for.`,
      path,
      jsonLd: [
        dataset({
          name: `Hacker News “Who is hiring?”, ${name}`,
          description: `The ${name} “Who is hiring?” thread on Hacker News, read by AI: job posts, companies, remote work, stated pay and the skills asked for, against the month before.`,
          path,
          apiPath: `/api/trends/months/${m.month}`,
          from: m.month,
          to: m.month,
          keywords: ['Hacker News', 'Who is hiring', 'jobs', name],
        }),
      ],
      image: {
        path: `/_card/hiring/months/${m.month}.png`,
        width: 1200,
        height: 630,
      },
      parents: [
        { name: 'Jobs', path: paths.jobs },
        { name: 'Trends', path: paths.jobTrends },
      ],
    });
  },
}).lazy(() => import('./trends.lazy').then((m) => m.MonthTrendRoute));
