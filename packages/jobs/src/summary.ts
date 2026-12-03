import type { Job, JobSummary } from '@repo/api';
import type { Posting } from './posting';
import { postParagraphs } from './postText';

export interface JobRow {
  id: number;
  posting: Posting;
  postedAt: Date;
  months: number;
}

/** Models write "unspecified" or "null" for what the post doesn't name. */
const PLACEHOLDER = /^(unspecified|unknown|null|none|n\/a|not specified|)$/i;
export const companyOf = (p: Posting) =>
  PLACEHOLDER.test(p.company.trim()) ? '' : p.company.trim();

/** A company's name as a URL segment: `Acme, Inc.` is `acme-inc`. */
export const companySlug = (name: string) =>
  name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** The post's title, or '' when the model wrote a placeholder. */
export const titleOf = (p: Posting) =>
  PLACEHOLDER.test(p.title.trim()) ? '' : p.title.trim();

/** The places a city string already names: "New York, NY" → new york, ny. */
const named = (city: string) =>
  new Set(
    city
      .split(/[,;/()]|\s+(?:or|and)\s+/i)
      .map((part) => part.trim().toLowerCase())
      .filter(Boolean)
  );

/**
 * Where a job is, each part once: posts often put the state or country in
 * the city too ("New York, NY" in NY, US), which read "New York, NY, NY, US".
 */
export const placeOf = (p: Posting): string | null => {
  const has = named(p.city ?? '');
  const parts: string[] = [];
  for (const part of [p.city, p.region, p.countryCode]) {
    const key = part?.trim().toLowerCase();
    if (!part || !key || (parts.length > 0 && has.has(key))) continue;
    if (parts.some((seen) => seen.toLowerCase() === key)) continue;
    parts.push(part.trim());
  }
  return parts.join(', ') || null;
};

export const toSummary = ({
  id,
  posting: p,
  postedAt,
  months,
}: JobRow): JobSummary => ({
  id,
  title: titleOf(p) || 'Open roles',
  company: companyOf(p),
  location: placeOf(p),
  remote: p.remote,
  remoteRegions: p.remoteRegions,
  seniority: p.seniority,
  employmentType: p.employmentType,
  salary: p.salary,
  salaryMin: p.salaryMin,
  salaryMax: p.salaryMax,
  skills: p.skills.slice(0, 8).map((s) => s.name),
  postedAt: postedAt.toISOString(),
  months,
});

export const toJob = (
  row: JobRow,
  extra: { html: string; author: string; closed: boolean }
): Job => ({
  ...toSummary(row),
  summary: row.posting.summary,
  timezones: row.posting.timezones,
  visa: row.posting.visa,
  equity: row.posting.equity,
  skillDetails: row.posting.skills,
  responsibilities: row.posting.responsibilities,
  qualifications: row.posting.qualifications,
  apply: row.posting.apply,
  post: postParagraphs(extra.html),
  author: extra.author,
  closed: extra.closed,
  companySlug: companySlug(companyOf(row.posting)),
});
