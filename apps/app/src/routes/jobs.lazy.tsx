import { CompanyPage, JobBoardPage, JobPage } from '@repo/job-board';
import { hasMonthPage } from '@repo/hiring-trends/slug';
import { paths } from '@repo/site';
import { createLazyRoute, getRouteApi } from '@tanstack/react-router';

const board = getRouteApi('/_site/jobs');

const skillHref =
  (slugs: Readonly<Record<string, string>> = {}) =>
  (skill: string) => {
    const slug = slugs[skill];
    return slug ? paths.jobSkillTrend(slug) : undefined;
  };
const job = getRouteApi('/_site/jobs/$id');
const company = getRouteApi('/_site/jobs/companies/$slug');

function Board() {
  const data = board.useLoaderData();
  return (
    <JobBoardPage
      board={data.board}
      country={data.visitorCountry ?? undefined}
      links={{
        job: paths.job,
        matches: paths.dashboardJobs,
        trends: paths.jobTrends,
        month: paths.jobMonthTrend,
      }}
    />
  );
}

export const JobsRoute = createLazyRoute('/_site/jobs')({ component: Board });

export const JobRoute = createLazyRoute('/_site/jobs/$id')({
  component: () => {
    const data = job.useLoaderData();
    return (
      <JobPage
        job={data.job}
        boardHref={paths.jobs}
        // Pathways can't answer while the model account refuses work.
        ask={data.modelOut ? undefined : paths.pathways}
        startThenAsk={paths.startThenAsk}
        skillHref={skillHref(data.skillTrends)}
      />
    );
  },
});

export const CompanyRoute = createLazyRoute('/_site/jobs/companies/$slug')({
  component: () => (
    <CompanyPage
      profile={company.useLoaderData()}
      boardHref={paths.jobs}
      jobHref={paths.job}
      monthHref={(m) => (hasMonthPage(m) ? paths.jobMonthTrend(m) : undefined)}
    />
  ),
});
