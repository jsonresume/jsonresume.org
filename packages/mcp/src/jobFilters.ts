import { type JobSummary, Sector, Seniority } from '@repo/api';
import { JOBS_FEED_PATH, searchQuery } from '@repo/job-board/feed';
import {
  filterJobs,
  loosenings,
  noFilters,
  type JobFilters,
} from '@repo/job-board/filters';
import { Schema } from 'effect';
import { Count, optional } from './params';

/** The job filters search_jobs and match_jobs take, as tool parameters. */
export const Filters = {
  query: optional(
    Schema.String,
    'Words that must each start a word of the title, company, place or skills'
  ),
  where: optional(
    Schema.Literals(['remote', 'anywhere', 'onsite']),
    'remote (any remote), anywhere (remote worldwide), onsite (office or hybrid)'
  ),
  seniority: optional(Seniority),
  min_salary: optional(
    Count,
    'Least yearly pay in USD; jobs that state no pay are left out'
  ),
  open_to: optional(
    Schema.String,
    'An ISO country code ("IN", "DE"): only jobs someone living there can take (based there, or remote and open to it)'
  ),
  industry: optional(
    Sector,
    'What the company works on (ai_ml, fintech, healthcare, developer_tools…): only jobs whose company is in it'
  ),
  limit: optional(Count, 'How many to return (default 20, at most 100)'),
};

type FilterInput = {
  query?: string | undefined;
  where?: JobFilters['where'] | undefined;
  seniority?: JobFilters['seniority'] | undefined;
  min_salary?: number | undefined;
  open_to?: string | undefined;
  industry?: JobFilters['industry'] | undefined;
  limit?: number | undefined;
};

export const filtersOf = (i: FilterInput): JobFilters => ({
  ...noFilters,
  query: i.query ?? '',
  where: i.where ?? null,
  seniority: i.seniority && i.seniority !== 'unspecified' ? i.seniority : null,
  // As the board reads ?pay=: none unless above 0, so the links agree.
  minSalary:
    i.min_salary !== undefined && i.min_salary > 0 ? i.min_salary : null,
  openTo: /^[a-z]{2}$/i.test(i.open_to?.trim() ?? '')
    ? (i.open_to ?? '').trim().toUpperCase()
    : null,
  industry: i.industry ?? null,
});
export const limitOf = (i: FilterInput) =>
  Math.min(Math.max(i.limit ?? 20, 1), 100);

/** Each filter as search_jobs names it. */
const PARAM: Record<keyof JobFilters, string> = {
  query: 'query',
  where: 'where',
  seniority: 'seniority',
  minSalary: 'min_salary',
  openTo: 'open_to',
  industry: 'industry',
};

/**
 * search_jobs's links (the same search on the board, and as an Atom feed),
 * and when nothing matches, each filter whose removal alone finds jobs, as
 * the board offers them.
 */
export const SearchLinks = {
  board_url: Schema.String,
  feed_url: Schema.String,
  without: Schema.Array(
    Schema.Struct({ filter: Schema.String, total: Schema.Number })
  ),
};

/** The jobs a search finds, a page of them, and its links. */
export const searchResult = <J extends JobSummary>(
  jobs: ReadonlyArray<J>,
  input: FilterInput
) => {
  const filters = filtersOf(input);
  const found = filterJobs(jobs, filters);
  const query = searchQuery(filters);
  return {
    total: found.length,
    jobs: found.slice(0, limitOf(input)),
    board_url: `https://jsonresume.org/jobs${query}`,
    feed_url: `https://jsonresume.org${JOBS_FEED_PATH}${query}`,
    without:
      found.length === 0
        ? loosenings(jobs, filters).map((l) => ({
            filter: PARAM[l.key],
            total: l.total,
          }))
        : [],
  };
};
