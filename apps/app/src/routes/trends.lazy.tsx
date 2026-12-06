import { countrySlug, industrySlug, skillSlug } from '@repo/hiring-trends/slug';
import {
  CountryPage,
  IndustryPage,
  MonthPage,
  SkillPage,
  TrendsPage,
} from '@repo/hiring-trends/ui';
import { paths } from '@repo/site';
import { createLazyRoute, getRouteApi } from '@tanstack/react-router';

const trends = getRouteApi('/_site/jobs/trends');
const skill = getRouteApi('/_site/jobs/trends/$skill');
const industry = getRouteApi('/_site/jobs/trends/industries/$industry');
const skillHref = (key: string) => paths.jobSkillTrend(skillSlug(key));
const country = getRouteApi('/_site/jobs/trends/countries/$country');
const industryHref = (key: string) => paths.jobIndustryTrend(industrySlug(key));
const countryHref = (code: string) => paths.jobCountryTrend(countrySlug(code));
const month = getRouteApi('/_site/jobs/trends/months/$month');

export const TrendsRoute = createLazyRoute('/_site/jobs/trends')({
  component: () => (
    <TrendsPage
      trends={trends.useLoaderData()}
      links={{
        board: paths.jobs,
        skill: skillHref,
        industry: industryHref,
        country: countryHref,
        month: paths.jobMonthTrend,
      }}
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

export const IndustryTrendRoute = createLazyRoute(
  '/_site/jobs/trends/industries/$industry'
)({
  component: () => (
    <IndustryPage
      trend={industry.useLoaderData()}
      links={{
        board: paths.jobs,
        trends: paths.jobTrends,
        skill: skillHref,
        jobs: (key) => `${paths.jobs}?industry=${key}`,
      }}
    />
  ),
});

export const CountryTrendRoute = createLazyRoute(
  '/_site/jobs/trends/countries/$country'
)({
  component: () => (
    <CountryPage
      trend={country.useLoaderData()}
      links={{
        board: paths.jobs,
        trends: paths.jobTrends,
        jobs: (code) => `${paths.jobs}?in=${code}`,
        skill: skillHref,
      }}
    />
  ),
});

export const MonthTrendRoute = createLazyRoute(
  '/_site/jobs/trends/months/$month'
)({
  component: () => (
    <MonthPage
      month={month.useLoaderData()}
      links={{
        board: paths.jobs,
        trends: paths.jobTrends,
        skill: skillHref,
        month: paths.jobMonthTrend,
        company: paths.jobCompany,
      }}
    />
  ),
});
