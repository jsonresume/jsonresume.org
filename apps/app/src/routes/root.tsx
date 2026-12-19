import { base, RouteProgress } from '@jsonresume/ui';
import type {
  CompanyProfile,
  CountryTrend,
  HiringMonth,
  ExploreResults,
  HiringTrends,
  IndustryTrend,
  Job,
  JobBoard,
  SkillTrend,
} from '@repo/api';
import type { ResumeProblem } from '@repo/domain';
import { FeedbackGate } from '@repo/feedback/gate';
import {
  authHintScript,
  NotFoundPage,
  SiteLayout,
  urlStateScript,
} from '@repo/site';
import type { Timeline } from '@repo/timeline';
import {
  createRootRouteWithContext,
  createRoute,
  HeadContent,
  Outlet,
  Scripts,
  useRouterState,
} from '@tanstack/react-router';

function RootDocument() {
  const loading = useRouterState({ select: (s) => s.status === 'pending' });
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    // The pre-paint scripts mark <html> before React hydrates it.
    <html lang="en" data-theme="system" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: authHintScript + urlStateScript }}
        />
        <HeadContent />
      </head>
      <body className={base}>
        <RouteProgress active={loading} />
        <Outlet />
        <FeedbackGate path={path} />
        <Scripts />
      </body>
    </html>
  );
}

/**
 * What the server hands a live render; empty when prerendering. Not
 * dehydrated: loaders read it and return what the page needs, since a
 * component reading it directly loses it on hydration.
 */
export interface RouterContext {
  /** Set when /@username has no resume to show (see ./resume.tsx). */
  resumeProblem?: ResumeProblem;
  /** The signed-in owner asked for their own page, which has no resume yet. */
  resumeOwner?: boolean;
  /** /jobs, read for this request (see ./jobs.tsx). */
  jobBoard?: JobBoard;
  /** /jobs/:id, or null when there is no such job. */
  job?: Job | null;
  /** /jobs: the visitor's country (Cloudflare's), to suggest a filter. */
  visitorCountry?: string | undefined;
  /** The job's skills that have a trend page, to their slugs. */
  jobSkillTrends?: Readonly<Record<string, string>>;
  /** The model account refuses work: the job page offers no Pathways asks. */
  jobModelOut?: boolean;
  /** /jobs/companies/:slug, or null when no such company is hiring. */
  company?: CompanyProfile | null;
  /** /jobs/trends, read for this request (see ./trends.tsx). */
  hiringTrends?: HiringTrends;
  /** /jobs/trends/:skill, or null when the skill has too few posts. */
  skillTrend?: SkillTrend | null;
  /** /jobs/trends/industries/:industry, or null without a page for it. */
  industryTrend?: IndustryTrend | null;
  /** /jobs/trends/countries/:country, or null without a page for it. */
  countryTrend?: CountryTrend | null;
  /** /jobs/trends/months/:month, or null when that month wasn't read. */
  hiringMonth?: HiringMonth | null;
  /** /explore, searched for this request (see ./explore.tsx). */
  explore?: ExploreResults;
  /** /@username/timeline, with the server's today (see ./timeline.tsx). */
  timeline?: { username: string; today: string; timeline: Timeline };
}

export const rootRoute = createRootRouteWithContext<RouterContext>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      // Every page sets its own title; this one only shows on the 404.
      { title: 'Page not found · JSON Resume' },
    ],
    // No font preloads: measured, they delay the first paint (they share
    // the connection with the stylesheet) and make nothing load sooner.
    links: [
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
    ],
  }),
  component: RootDocument,
  notFoundComponent: () => (
    <SiteLayout>
      <NotFoundPage />
    </SiteLayout>
  ),
});

/**
 * The site's pages: header, navigation, footer. The dashboard (./app.tsx)
 * has its own full-screen layout instead.
 */
export const siteRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: '_site',
  component: () => (
    <SiteLayout>
      <Outlet />
    </SiteLayout>
  ),
});
