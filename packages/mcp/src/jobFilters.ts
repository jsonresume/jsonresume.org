import { Sector, Seniority } from '@repo/api';
import { noFilters, type JobFilters } from '@repo/job-board/filters';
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
  minSalary: i.min_salary ?? null,
  openTo: /^[a-z]{2}$/i.test(i.open_to?.trim() ?? '')
    ? (i.open_to ?? '').trim().toUpperCase()
    : null,
  industry: i.industry ?? null,
});
export const limitOf = (i: FilterInput) =>
  Math.min(Math.max(i.limit ?? 20, 1), 100);
