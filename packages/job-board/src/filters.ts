import {
  type JobSummary,
  type Sector,
  type Seniority,
  sectorLabels,
} from '@repo/api';
import { eligibility } from '@repo/jobs/eligibility';
import { seniorityLabels } from './format';

/** Where the work happens, as the filter offers it. */
export type WhereFilter = 'remote' | 'anywhere' | 'onsite';

export interface JobFilters {
  query: string;
  where: WhereFilter | null;
  seniority: Seniority | null;
  /** Least annual pay in USD; jobs that state none are left out. */
  minSalary: number | null;
  /**
   * An ISO country code: only jobs someone living there can take (based
   * there, or remote and open to it), as job matching reads them.
   */
  openTo: string | null;
  /** What the company works on: jobs whose facts name this sector. */
  industry: Sector | null;
}

export const noFilters: JobFilters = {
  query: '',
  where: null,
  seniority: null,
  minSalary: null,
  openTo: null,
  industry: null,
};

/** The filters as the URL keeps them (?q=, ?where=, ?level=, ?pay=, ?in=, ?industry=). */
export interface FilterParams {
  q: string | null;
  where: string | null;
  level: string | null;
  pay: string | null;
  in: string | null;
  industry: string | null;
}

const wheres: ReadonlyArray<string> = ['remote', 'anywhere', 'onsite'];
const isWhere = (v: string | null): v is WhereFilter =>
  v !== null && wheres.includes(v);
const isSector = (v: string | null): v is Sector =>
  v !== null && Object.hasOwn(sectorLabels, v);
const isSeniority = (v: string | null): v is Seniority =>
  v !== null && v !== 'unspecified' && Object.hasOwn(seniorityLabels, v);

/** The filters, read from the URL's strings; anything unknown is ignored. */
export const readFilters = (params: FilterParams): JobFilters => {
  const pay = Number(params.pay);
  const openTo = params.in?.toUpperCase() ?? null;
  return {
    query: params.q ?? '',
    where: isWhere(params.where) ? params.where : null,
    seniority: isSeniority(params.level) ? params.level : null,
    minSalary: Number.isFinite(pay) && pay > 0 ? pay : null,
    openTo: openTo && /^[A-Z]{2}$/.test(openTo) ? openTo : null,
    industry: isSector(params.industry) ? params.industry : null,
  };
};

const matchesWhere = (job: JobSummary, where: WhereFilter | null) => {
  switch (where) {
    case null:
      return true;
    case 'remote':
      return job.remote === 'remote_region' || job.remote === 'remote_global';
    case 'anywhere':
      return job.remote === 'remote_global';
    case 'onsite':
      return job.remote === 'onsite' || job.remote === 'hybrid';
  }
};

const haystack = (job: JobSummary) =>
  [
    job.title,
    job.company,
    job.location ?? '',
    ...job.skills,
    ...job.remoteRegions,
  ]
    .join(' ')
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .filter(Boolean);

/**
 * Jobs matching every filter. Each search word must start a word of the
 * job's title, company, place or skills ("us" finds US, not Rust), so a
 * half-typed word already finds something. Jobs where every word is whole
 * come first ("java" lists Java jobs before JavaScript ones), each group
 * in the board's own order.
 */
export const filterJobs = <J extends JobSummary>(
  jobs: ReadonlyArray<J>,
  filters: JobFilters
): J[] => {
  const words = filters.query.toLowerCase().split(/\s+/).filter(Boolean);
  const whole: J[] = [];
  const started: J[] = [];
  for (const job of jobs) {
    if (!matchesWhere(job, filters.where)) continue;
    if (filters.seniority && job.seniority !== filters.seniority) continue;
    if (filters.openTo && eligibility(job, filters.openTo) !== 'yes') continue;
    if (filters.industry && !job.sectors?.includes(filters.industry)) continue;
    if (filters.minSalary !== null) {
      const top = job.salaryMax ?? job.salaryMin;
      if (top === null || top < filters.minSalary) continue;
    }
    const text = haystack(job);
    if (!words.every((word) => text.some((w) => w.startsWith(word)))) continue;
    (words.every((word) => text.includes(word)) ? whole : started).push(job);
  }
  return [...whole, ...started];
};

/** A filter in use, and how many jobs come back without it alone. */
export interface Loosening {
  key: keyof JobFilters;
  total: number;
}

/**
 * When nothing matches: each filter in use whose removal alone brings jobs
 * back, most jobs first. 37 of 210 settled searches on /jobs found none in
 * the two weeks to 2026-12-18 (a level with a country, a word), and the
 * empty list only said to try fewer filters.
 */
export const loosenings = (
  jobs: ReadonlyArray<JobSummary>,
  filters: JobFilters
): Loosening[] =>
  (Object.keys(noFilters) as Array<keyof JobFilters>)
    .filter((key) => filters[key] !== noFilters[key])
    .map((key) => ({
      key,
      total: filterJobs(jobs, { ...filters, [key]: noFilters[key] }).length,
    }))
    .filter((l) => l.total > 0)
    .sort((a, b) => b.total - a.total);
