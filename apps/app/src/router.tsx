import { createRouter } from '@tanstack/react-router';
import { routeErrors } from './routeErrors';
import { blogRoute, postRoute } from './routes/blog';
import {
  aiRoute,
  cliRoute,
  developersRoute,
  gettingStartedRoute,
  homeRoute,
  jobSchemaRoute,
  companySchemaRoute,
  mcpRoute,
  mediaRoute,
  projectsRoute,
  registryRoute,
  schemaRoute,
  startRoute,
  appsRoute,
  teamRoute,
  contributorsRoute,
  themeDevelopmentRoute,
  themesRoute,
} from './routes/pages';
import {
  dashboardRoute,
  editorRoute,
  jobsMatchesRoute,
  overviewRoute,
  pathwaysRoute,
  resumeSettingsRoute,
  settingsRoute,
} from './routes/app';
import {
  authorizeRoute,
  chooseUsernameRoute,
  forgotPasswordRoute,
  resetPasswordRoute,
  signInRoute,
  signUpRoute,
} from './routes/auth';
import { privacyRoute, termsRoute } from './routes/docs';
import { companySpecRoute, jobSpecRoute, resumeSpecRoute } from './routes/spec';
import { emailSettingsRoute } from './routes/emails';
import { jobEmailStopRoute } from './routes/jobEmail';
import { exploreRoute } from './routes/explore';
import { companyRoute, jobRoute, jobsRoute } from './routes/jobs';
import {
  industryTrendRoute,
  countryTrendRoute,
  skillTrendRoute,
  trendsRoute,
} from './routes/trends';
import { monthTrendRoute } from './routes/trendMonth';
import {
  exampleRoute,
  examplesRoute,
  guideRoute,
  guidesRoute,
} from './routes/examples';
import { resumeRoute } from './routes/resume';
import { themeRoute } from './routes/theme';
import { timelineRoute } from './routes/timeline';
import { rootRoute, siteRoute, type RouterContext } from './routes/root';

export const routeTree = rootRoute.addChildren([
  siteRoute.addChildren([
    homeRoute,
    gettingStartedRoute,
    schemaRoute,
    jobSchemaRoute,
    companySchemaRoute,
    cliRoute,
    developersRoute,
    aiRoute,
    startRoute,
    appsRoute,
    themesRoute,
    examplesRoute,
    exampleRoute,
    guidesRoute,
    guideRoute,
    themeRoute,
    themeDevelopmentRoute,
    projectsRoute,
    teamRoute,
    contributorsRoute,
    mediaRoute,
    mcpRoute,
    registryRoute,
    jobsRoute,
    jobRoute,
    companyRoute,
    trendsRoute,
    skillTrendRoute,
    industryTrendRoute,
    countryTrendRoute,
    monthTrendRoute,
    exploreRoute,
    privacyRoute,
    resumeSpecRoute,
    jobSpecRoute,
    companySpecRoute,
    jobEmailStopRoute,
    emailSettingsRoute,
    termsRoute,
    blogRoute,
    postRoute,
    resumeRoute,
    timelineRoute,
    signInRoute,
    signUpRoute,
    chooseUsernameRoute,
    forgotPasswordRoute,
    resetPasswordRoute,
    authorizeRoute,
  ]),
  dashboardRoute.addChildren([
    overviewRoute,
    editorRoute,
    resumeSettingsRoute,
    jobsMatchesRoute,
    pathwaysRoute,
    settingsRoute,
  ]),
]);

/**
 * A fresh router: per request on the server (with what that request found,
 * as context), once in the browser.
 */
export function createAppRouter(context: RouterContext = {}) {
  return createRouter({
    routeTree,
    context,
    scrollRestoration: true,
    // Pages fade into each other; a filter or search that only changes the
    // query string updates in place.
    defaultViewTransition: {
      types: ({ pathChanged }) => (pathChanged ? ['page'] : false),
    },
    ...routeErrors,
  });
}

export type AppRouter = ReturnType<typeof createAppRouter>;

declare module '@tanstack/react-router' {
  interface Register {
    router: AppRouter;
  }
}
