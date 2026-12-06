import { trendsSummary } from '@repo/hiring-trends/summary';
import { dataset, pageHead, paths } from '@repo/site';
import { createRoute, notFound, redirect } from '@tanstack/react-router';
import { siteRoute } from './root';

const reload = (href: string) => redirect({ href, reloadDocument: true });
const percent = (share: number) => `${Math.round(share * 100)}%`;
const SOURCE = ['Hacker News', 'Who is hiring', 'jobs', 'hiring trends'];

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
      jsonLd: trends
        ? [
            dataset({
              name: 'Hacker News hiring trends',
              description:
                'Every Hacker News “Ask HN: Who is hiring?” thread since April 2011 counted, and every post since September 2025 read for its role, place, remote terms, pay, visa, skills and company; with “Who wants to be hired?” posts since 2014. Month by month, updated hourly.',
              path: paths.jobTrends,
              apiPath: '/api/trends',
              from: trends.history[0]?.month ?? trends.firstMonth,
              to: trends.window.to,
              updatedAt: trends.updatedAt,
              keywords: [...SOURCE, 'remote work', 'salaries', 'skills'],
            }),
          ]
        : [],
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
    // The router decodes the param ("c/c++"): encode it again for URLs.
    const slug = encodeURIComponent(params.skill);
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
      path: paths.jobSkillTrend(slug),
      jsonLd: [
        dataset({
          name: `${trend.name} in Hacker News job posts`,
          description: `The share of Hacker News “Who is hiring?” job posts asking for ${trend.name} each month, with stated pay, remote work, levels, the skills asked for with it and the companies hiring, and its share of “Who wants to be hired?” posts each year since 2014.`,
          path: paths.jobSkillTrend(slug),
          apiPath: `/api/trends/skills/${slug}`,
          from: trend.months[0]?.month ?? trend.window.from,
          to: trend.window.to,
          keywords: [...SOURCE, trend.name],
        }),
      ],
      image: {
        path: `/_card/hiring/skills/${slug}.png`,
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

export const industryTrendRoute = createRoute({
  getParentRoute: () => siteRoute,
  path: '/jobs/trends/industries/$industry',
  loader: ({ context, location }) => {
    if (context.industryTrend === null) throw notFound();
    if (context.industryTrend) return context.industryTrend;
    throw reload(location.href);
  },
  head: ({ loaderData: trend, params }) => {
    if (!trend) return {};
    const paid = trend.pay
      ? `, at a median stated $${Math.round(trend.pay.median / 1000)}k a year`
      : '';
    return pageHead({
      title: `${trend.name} jobs on Hacker News: who is hiring and pay`,
      crumb: trend.name,
      description: `${percent(
        trend.share
      )} of Hacker News “Who is hiring?” posts are from ${trend.name.toLowerCase()} companies${paid}. How remote they are, the skills they ask for and who is hiring.`,
      path: paths.jobIndustryTrend(params.industry),
      jsonLd: [
        dataset({
          name: `${trend.name} companies in Hacker News job posts`,
          description: `The share of Hacker News “Who is hiring?” job posts from ${trend.name.toLowerCase()} companies each month, with their remote work, stated pay, levels, company stages, the skills they ask for and who is hiring.`,
          path: paths.jobIndustryTrend(params.industry),
          apiPath: `/api/trends/industries/${params.industry}`,
          from: trend.months[0]?.month ?? trend.from,
          to: trend.to,
          keywords: [...SOURCE, trend.name],
        }),
      ],
      image: {
        path: `/_card/hiring/industries/${params.industry}.png`,
        width: 1200,
        height: 630,
      },
      parents: [
        { name: 'Jobs', path: paths.jobs },
        { name: 'Trends', path: paths.jobTrends },
      ],
    });
  },
}).lazy(() => import('./trends.lazy').then((m) => m.IndustryTrendRoute));

export const countryTrendRoute = createRoute({
  getParentRoute: () => siteRoute,
  path: '/jobs/trends/countries/$country',
  loader: ({ context, location }) => {
    if (context.countryTrend === null) throw notFound();
    if (context.countryTrend) return context.countryTrend;
    throw reload(location.href);
  },
  head: ({ loaderData: trend, params }) => {
    if (!trend) return {};
    const path = paths.jobCountryTrend(params.country);
    return pageHead({
      title: `Hacker News jobs open to people in ${trend.name}`,
      crumb: trend.name,
      description: `${trend.open} of ${trend.posts} Hacker News “Who is hiring?” posts were open to someone in ${trend.name} (${trend.local} based there), against ${trend.seekers} people there seeking work. The skills each side names.`,
      path,
      jsonLd: [
        dataset({
          name: `Hacker News job posts open to people in ${trend.name}`,
          description: `Each month's Hacker News “Who is hiring?” posts open to someone in ${trend.name} (based there, remote for its region or anywhere), against “Who wants to be hired?” posts from people there, with the skills each side names and stated pay.`,
          path,
          apiPath: `/api/trends/countries/${params.country}`,
          from: trend.months[0]?.month ?? trend.from,
          to: trend.to,
          keywords: [...SOURCE, trend.name, 'remote jobs'],
        }),
      ],
      image: {
        path: `/_card/hiring/countries/${params.country}.png`,
        width: 1200,
        height: 630,
      },
      parents: [
        { name: 'Jobs', path: paths.jobs },
        { name: 'Trends', path: paths.jobTrends },
      ],
    });
  },
}).lazy(() => import('./trends.lazy').then((m) => m.CountryTrendRoute));
