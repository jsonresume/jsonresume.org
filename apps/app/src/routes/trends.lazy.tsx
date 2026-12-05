import { skillSlug } from '@repo/hiring-trends/slug';
import { SkillPage, TrendsPage } from '@repo/hiring-trends/ui';
import { paths } from '@repo/site';
import { createLazyRoute, getRouteApi } from '@tanstack/react-router';

const trends = getRouteApi('/_site/jobs/trends');
const skill = getRouteApi('/_site/jobs/trends/$skill');
const skillHref = (key: string) => paths.jobSkillTrend(skillSlug(key));

export const TrendsRoute = createLazyRoute('/_site/jobs/trends')({
  component: () => (
    <TrendsPage
      trends={trends.useLoaderData()}
      links={{ board: paths.jobs, skill: skillHref }}
    />
  ),
});

export const SkillTrendRoute = createLazyRoute('/_site/jobs/trends/$skill')({
  component: () => (
    <SkillPage
      trend={skill.useLoaderData()}
      links={{
        board: paths.jobs,
        trends: paths.jobTrends,
        jobs: (name) => `${paths.jobs}?q=${encodeURIComponent(name)}`,
        skill: skillHref,
      }}
    />
  ),
});
