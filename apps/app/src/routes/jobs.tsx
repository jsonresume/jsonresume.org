import { jobDescription } from '@repo/job-board/format';
import { jobPosting, pageHead, paths } from '@repo/site';
import { createRoute, notFound, redirect } from '@tanstack/react-router';
import { siteRoute } from './root';

/** Rendered by the server per request, with the data as router context. */
const reload = (href: string) => redirect({ href, reloadDocument: true });

/**
 * /jobs. The server reads the board and renders this route with it, so the
 * page is never prerendered (see entry-server's paths).
 */
export const jobsRoute = createRoute({
  getParentRoute: () => siteRoute,
  path: paths.jobs,
  // Router context isn't dehydrated: what the page needs after hydration
  // travels as loader data.
  loader: ({ context, location }) => {
    if (context.jobBoard)
      return {
        board: context.jobBoard,
        visitorCountry: context.visitorCountry ?? null,
      };
    throw reload(location.href);
  },
  head: ({ loaderData }) =>
    pageHead({
      title: 'Jobs from Hacker News',
      crumb: 'Jobs',
      description: `${
        loaderData?.board.jobs.length ?? 'Hundreds of'
      } open roles from Hacker News "Who is hiring?", searchable by skill, place, level and pay, and ranked against your resume.`,
      path: paths.jobs,
      // Served by the server (jobPages.ts, @repo/job-board/feed).
      feed: { title: 'Jobs from Hacker News', path: '/jobs/feed.xml' },
    }),
}).lazy(() => import('./jobs.lazy').then((m) => m.JobsRoute));

export const jobRoute = createRoute({
  getParentRoute: () => siteRoute,
  path: '/jobs/$id',
  loader: ({ context, location }) => {
    if (context.job === null) throw notFound();
    if (context.job)
      return {
        job: context.job,
        skillTrends: context.jobSkillTrends ?? {},
        modelOut: context.jobModelOut ?? false,
      };
    throw reload(location.href);
  },
  head: ({ loaderData }) => {
    const job = loaderData?.job;
    if (!job) return {};
    const title = job.company ? `${job.title} at ${job.company}` : job.title;
    // For Google's job search, when the posting can be complete.
    const posting = jobPosting(job);
    return pageHead({
      title,
      description: jobDescription(job),
      path: paths.job(job.id),
      parents: [{ name: 'Jobs', path: paths.jobs }],
      jsonLd: posting ? [posting] : [],
    });
  },
}).lazy(() => import('./jobs.lazy').then((m) => m.JobRoute));

export const companyRoute = createRoute({
  getParentRoute: () => siteRoute,
  path: '/jobs/companies/$slug',
  loader: ({ context, location }) => {
    if (context.company === null) throw notFound();
    if (context.company) return context.company;
    throw reload(location.href);
  },
  head: ({ loaderData: profile }) => {
    if (!profile) return {};
    const { name } = profile.company;
    const count = profile.jobs.length;
    const past = count === 0 ? profile.past?.length ?? 0 : 0;
    return pageHead({
      title: `Jobs at ${name}`,
      description:
        past > 0
          ? `${name} has no open jobs on Hacker News "Who is hiring?" right now: ${
              past === 1
                ? 'its most recent past role'
                : `its ${past} most recent past roles`
            }, with where they worked and the technologies they asked for.`
          : `${count} open ${
              count === 1 ? 'job' : 'jobs'
            } at ${name} from Hacker News "Who is hiring?", with where they work and the technologies they ask for.`,
      path: paths.jobCompany(profile.slug),
      parents: [{ name: 'Jobs', path: paths.jobs }],
    });
  },
}).lazy(() => import('./jobs.lazy').then((m) => m.CompanyRoute));
