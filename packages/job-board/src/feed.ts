import { type JobSummary, sectorLabels } from '@repo/api';
import {
  type FilterParams,
  filterJobs,
  type JobFilters,
  readFilters,
} from './filters';
import { salaryText, seniorityLabels, whereText } from './format';

/** Where the feed lives; the board's filters work on it as query strings. */
export const JOBS_FEED_PATH = '/jobs/feed.xml';

/** The newest posts a feed carries: a month's thread is ~400, readers poll often. */
const LIMIT = 100;

/** A character XML 1.0 allows: tab, newlines, and no other control character. */
const allowed = (char: string) => {
  const code = char.codePointAt(0) ?? 0;
  return code === 9 || code === 10 || code === 13
    ? true
    : code >= 32 && code !== 0xfffe && code !== 0xffff;
};

/** Text without the characters XML forbids, escaped or not. */
const clean = (text: string) => [...text].filter(allowed).join('');

/** Text as XML allows it: forbidden characters dropped, markup escaped. */
const escape = (text: string) =>
  clean(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const whereWords = {
  remote: 'remote',
  anywhere: 'remote anywhere',
  onsite: 'on-site or hybrid',
};

/** The filters in words, for the feed's title: “rust”, remote, $150k+. */
export const describeFilters = (f: JobFilters) =>
  [
    f.query.trim() ? `“${f.query.trim()}”` : '',
    f.where ? whereWords[f.where] : '',
    f.seniority ? seniorityLabels[f.seniority] : '',
    f.minSalary === null
      ? ''
      : f.minSalary >= 1000
      ? `$${Math.round(f.minSalary / 1000)}k+`
      : `$${f.minSalary}+`,
    f.openTo ? `open to ${f.openTo}` : '',
    f.industry ? sectorLabels[f.industry] : '',
  ]
    .filter(Boolean)
    .join(', ');

/**
 * The board's query string for the filters it understood, '' when none:
 * the same search always has the same feed id, whatever else the URL held.
 * search_jobs links its results with it, on the board and as this feed.
 */
export const searchQuery = (f: JobFilters) => {
  const search = new URLSearchParams();
  const pairs: ReadonlyArray<[string, string | null]> = [
    ['q', clean(f.query).trim() || null],
    ['where', f.where],
    ['level', f.seniority],
    ['pay', f.minSalary === null ? null : String(f.minSalary)],
    ['in', f.openTo],
    ['industry', f.industry],
  ];
  for (const [key, value] of pairs) if (value) search.set(key, value);
  const text = search.toString();
  return text ? `?${text}` : '';
};

/** One post as a reader shows it: what, where, pay and skills. */
const summary = (job: JobSummary) =>
  [
    job.company,
    whereText(job),
    salaryText(job) ?? '',
    job.skills.slice(0, 8).join(', '),
  ]
    .filter(Boolean)
    .join(' · ');

const toTime = (postedAt: string) => {
  const time = new Date(postedAt);
  return Number.isNaN(time.getTime()) ? new Date(0) : time;
};

/**
 * The open jobs as an Atom feed (RFC 4287), newest post first, narrowed by
 * the board's filters, so a feed reader (or Slack, or an agent) can follow
 * a search: before it, nothing let people follow new posts. Its readers
 * show only as polls in Caddy's access log (analytics ids rotate daily,
 * so return visits can't be counted there).
 */
export function jobsFeed(
  site: string,
  jobs: ReadonlyArray<JobSummary>,
  params: FilterParams
) {
  const filters = readFilters(params);
  const url = (path: string) => `${site}${path}`;
  const newest = [...filterJobs(jobs, filters)]
    .sort((a, b) => toTime(b.postedAt).getTime() - toTime(a.postedAt).getTime())
    .slice(0, LIMIT);
  const words = describeFilters(filters);
  const query = searchQuery(filters);
  const updated = toTime(newest[0]?.postedAt ?? '').toISOString();
  const entries = newest.map((job) => {
    const link = url(`/jobs/${job.id}`);
    const title = job.company ? `${job.title} at ${job.company}` : job.title;
    return [
      '  <entry>',
      `    <title>${escape(title)}</title>`,
      `    <link href="${escape(link)}"/>`,
      `    <id>${escape(link)}</id>`,
      `    <updated>${toTime(job.postedAt).toISOString()}</updated>`,
      `    <summary>${escape(summary(job))}</summary>`,
      '  </entry>',
    ].join('\n');
  });
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    `  <title>${escape(
      `Hacker News jobs${words ? `: ${words}` : ''}`
    )}</title>`,
    `  <subtitle>Open roles from Hacker News “Who is hiring?”, read and tidied by JSON Resume.</subtitle>`,
    `  <link href="${escape(url(`/jobs${query}`))}"/>`,
    `  <link rel="self" href="${escape(url(`${JOBS_FEED_PATH}${query}`))}"/>`,
    `  <id>${escape(url(`${JOBS_FEED_PATH}${query}`))}</id>`,
    `  <updated>${updated}</updated>`,
    '  <author><name>JSON Resume</name></author>',
    ...entries,
    '</feed>',
    '',
  ].join('\n');
}
