import type {
  EmploymentType,
  JobSummary,
  RemoteScope,
  Seniority,
} from '@repo/api';
import { payInUsdPerYear } from '@repo/api/jobPay';

export const remoteLabels: Record<RemoteScope, string> = {
  onsite: 'On-site',
  hybrid: 'Hybrid',
  remote_region: 'Remote',
  remote_global: 'Remote, anywhere',
  unspecified: '',
};

export const seniorityLabels: Record<Seniority, string> = {
  intern: 'Intern',
  junior: 'Junior',
  mid: 'Mid-level',
  senior: 'Senior',
  staff_plus: 'Staff+',
  lead_management: 'Lead / manager',
  unspecified: '',
};

export const employmentLabels: Record<EmploymentType, string> = {
  full_time: 'Full-time',
  part_time: 'Part-time',
  contract: 'Contract',
  internship: 'Internship',
  cofounder: 'Co-founder',
  unspecified: '',
};

/** "Remote (US, Canada)", "Hybrid", or '' when the post doesn't say. */
export const remoteText = (job: Pick<JobSummary, 'remote' | 'remoteRegions'>) =>
  job.remote === 'remote_region' && job.remoteRegions.length > 0
    ? `Remote (${job.remoteRegions.join(', ')})`
    : remoteLabels[job.remote];

/**
 * Where a job is: "Remote (US) · Berlin", the place left out when the
 * remote regions already say it ("Remote (US)", not "Remote (US) · US").
 */
export const whereText = (
  job: Pick<JobSummary, 'remote' | 'remoteRegions' | 'location'>
) =>
  [
    remoteText(job),
    job.location && !job.remoteRegions.includes(job.location)
      ? job.location
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

const thousands = (n: number) =>
  n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${n}`;

const range = (min: number | null, max: number | null) =>
  min !== null && max !== null && min !== max
    ? `${thousands(min)}–${thousands(max)}`
    : thousands(min ?? max ?? 0);

const SHORT = 40;
const MONEY = /[$€£¥₹]\s?\d|\d\s?[kK]\b|\b(?:USD|EUR|GBP|CAD|AUD|INR)\s?\d/;
const CLAUSE = /,\s|;|\s\+\s|\s\(|\s(?:plus|with)\s/i;

/**
 * The pay's first clause when the whole is too long and nothing after it
 * names another amount: "$100K–$120K CAD base" from "… + 10–20%
 * performance pay". It must hold a number: "Health insurance, competitive
 * salary" is no pay. 35 of 195 open posts with pay worded it in over 40
 * characters (2026-12-16), so the page showed US dollars for pay posted
 * in Canadian dollars or euros.
 */
const leadClause = (salary: string): string | null => {
  const lead = salary.split(CLAUSE)[0]?.trim() ?? '';
  const rest = salary.slice(lead.length);
  return lead.length <= SHORT && /\d/.test(lead) && !MONEY.test(rest)
    ? lead
    : null;
};

/**
 * "$150k–$200k" when the post pays US dollars a year. Pay by the hour or
 * month, or in another currency, is shown in the post's own words ("£80k",
 * "$27–34/hr"), or their first clause when that says it; otherwise the
 * converted numbers are marked as approximate.
 */
export const salaryText = (
  job: Pick<JobSummary, 'salary' | 'salaryMin' | 'salaryMax'>
): string | null => {
  const { salaryMin: min, salaryMax: max } = job;
  const stated = min !== null || max !== null;
  if (stated && payInUsdPerYear(job.salary)) return range(min, max);
  if (job.salary && job.salary.length <= SHORT) return job.salary;
  const lead = job.salary ? leadClause(job.salary) : null;
  if (lead) return lead;
  return stated ? `≈ ${range(min, max)} a year` : null;
};

const DAY = 86_400_000;

/** "Today", "3 days ago", "Sep 2": how long a post has been up. */
export const postedText = (iso: string, now = Date.now()) => {
  const days = Math.floor((now - new Date(iso).getTime()) / DAY);
  if (days < 1) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
};

/** "Posted 4 months running", for a role reposted each month. */
export const monthsText = (months: number) =>
  months > 1 ? `Posted ${months} months running` : null;

/** The HN discussion for a post. */
export const hnUrl = (id: number) =>
  `https://news.ycombinator.com/item?id=${id}`;

/** The company, or a note that the post doesn't name one. */
export const companyText = (company: string) => company || 'Company not named';

/**
 * A skill as one line, its keywords after its name: "Go: gRPC". Keywords
 * that only repeat the name are dropped: 1 skill in 18 on the board
 * repeated it, showing as "React: React".
 */
export const skillText = (skill: {
  name: string;
  keywords: ReadonlyArray<string>;
}) => {
  const extra = skill.keywords.filter(
    (k) => k.trim().toLowerCase() !== skill.name.trim().toLowerCase()
  );
  return extra.length ? `${skill.name}: ${extra.join(', ')}` : skill.name;
};

/**
 * A job page's description for search results: where, what kind and the
 * pay first, which a searcher scans for, then the summary. Most job-page
 * visitors arrive from ordinary Google results (about 160 a week, 12-14),
 * and the summary alone said none of these.
 */
export const jobDescription = (
  job: Pick<
    JobSummary,
    | 'title'
    | 'company'
    | 'remote'
    | 'remoteRegions'
    | 'location'
    | 'employmentType'
    | 'salary'
    | 'salaryMin'
    | 'salaryMax'
  > & { summary: string }
) => {
  const facts = [
    whereText(job),
    employmentLabels[job.employmentType],
    salaryText(job),
  ]
    .filter(Boolean)
    .join(' · ');
  const title = job.company ? `${job.title} at ${job.company}` : job.title;
  return [facts && `${facts}.`, job.summary || `${title}.`]
    .filter(Boolean)
    .join(' ');
};
