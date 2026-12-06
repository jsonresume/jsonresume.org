import type { Job, JobSummary, Sector } from '@repo/api';
import type { Posting } from './posting';
import { placeText } from './place';
import { postParagraphs } from './postText';
import { countryCodeOf, regionCountries } from './regions';

/** A remote post's countries, from its regions; none for anywhere. */
const remoteCountries = (p: Posting): string[] => {
  if (p.remote !== 'remote_region') return [];
  const codes = regionCountries(p.remoteRegions);
  return codes === 'everywhere' ? [] : [...codes];
};

export interface JobRow {
  id: number;
  posting: Posting;
  postedAt: Date;
  months: number;
  /** The company's sectors, when its facts have been read. */
  sectors?: ReadonlyArray<Sector>;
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

/** Where a job is, each part once (see placeText). */
export const placeOf = (p: Posting): string | null =>
  placeText(p.city, p.region, p.countryCode);

export const toSummary = ({
  id,
  posting: p,
  postedAt,
  months,
  sectors,
}: JobRow): JobSummary => ({
  id,
  title: titleOf(p) || 'Open roles',
  company: companyOf(p),
  location: placeOf(p),
  remote: p.remote,
  remoteRegions: p.remoteRegions,
  countryCode: countryCodeOf(p.countryCode ?? '') ?? null,
  seniority: p.seniority,
  employmentType: p.employmentType,
  salary: p.salary,
  salaryMin: p.salaryMin,
  salaryMax: p.salaryMax,
  skills: p.skills.slice(0, 8).map((s) => s.name),
  postedAt: postedAt.toISOString(),
  months,
  ...(sectors ? { sectors } : {}),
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
  countryCode: countryCodeOf(row.posting.countryCode ?? '') ?? null,
  applicantCountries: remoteCountries(row.posting),
});
