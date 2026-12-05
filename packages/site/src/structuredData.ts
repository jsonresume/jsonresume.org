import { external, paths, siteUrl } from './links';

/**
 * Schema.org structured data (JSON-LD) for the site's pages: who publishes
 * it, how to search it, where a page sits. Rendered by the route's head as
 * `<script type="application/ld+json">` (see pageHead).
 */
export type JsonLd = Readonly<Record<string, unknown>>;

/** One step of a page's breadcrumb trail: a name and its path. */
export interface Crumb {
  name: string;
  path: string;
}

const context = 'https://schema.org';
const organizationId = `${siteUrl}/#organization`;
const absolute = (path: string) => `${siteUrl}${path === '/' ? '/' : path}`;

/** The JSON Resume project, the publisher of every page. */
export const organization = (): JsonLd => ({
  '@context': context,
  '@type': 'Organization',
  '@id': organizationId,
  name: 'JSON Resume',
  url: absolute('/'),
  logo: `${siteUrl}/favicon.svg`,
  sameAs: [external.github, 'https://github.com/jsonresume'],
});

/** The site, searchable through Explore (/explore?q=). */
export const webSite = (): JsonLd => ({
  '@context': context,
  '@type': 'WebSite',
  '@id': `${siteUrl}/#website`,
  name: 'JSON Resume',
  url: absolute('/'),
  publisher: { '@id': organizationId },
  potentialAction: {
    '@type': 'SearchAction',
    target: {
      '@type': 'EntryPoint',
      urlTemplate: `${siteUrl}${paths.explore}?q={search_term_string}`,
    },
    'query-input': 'required name=search_term_string',
  },
});

/** Home, then each crumb in order: where a page sits on the site. */
export const breadcrumbList = (crumbs: ReadonlyArray<Crumb>): JsonLd => ({
  '@context': context,
  '@type': 'BreadcrumbList',
  itemListElement: [{ name: 'Home', path: paths.home }, ...crumbs].map(
    (crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: absolute(crumb.path),
    })
  ),
});

/** A blog post: its headline, author and date. */
export const blogPosting = (post: {
  title: string;
  description?: string;
  date: string;
  author: string;
  path: string;
}): JsonLd => ({
  '@context': context,
  '@type': 'BlogPosting',
  headline: post.title,
  ...(post.description ? { description: post.description } : {}),
  datePublished: post.date,
  author: { '@type': 'Person', name: post.author },
  publisher: { '@id': organizationId },
  mainEntityOfPage: absolute(post.path),
  image: `${siteUrl}/og.png`,
});

/** What jobPosting reads from a job (`Job` in @repo/api). */
export interface PostingInput {
  id: number;
  title: string;
  company: string;
  location: string | null;
  remote: string;
  remoteRegions: ReadonlyArray<string>;
  employmentType: string;
  salaryMin: number | null;
  salaryMax: number | null;
  postedAt: string;
  post: ReadonlyArray<string>;
  closed: boolean;
}

/** Days a post stays on the board (OPEN_DAYS in @repo/jobs). */
const OPEN_DAYS = 62;
const DAY = 86_400_000;
const EMPLOYMENT: Readonly<Record<string, string>> = {
  full_time: 'FULL_TIME',
  part_time: 'PART_TIME',
  contract: 'CONTRACTOR',
  internship: 'INTERN',
};
const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** A remote region as a place: time zones and "Worldwide" are not one. */
const NOT_PLACES = /\d|gmt|utc|cet|pst|est|worldwide|anywhere|global/i;
const area = (name: string) => ({
  '@type':
    /^[A-Z]{2}$/.test(name) && name !== 'EU' ? 'Country' : 'AdministrativeArea',
  name,
});
const places = (regions: ReadonlyArray<string>) =>
  regions.filter((r) => !NOT_PLACES.test(r)).map(area);

/**
 * A job as a schema.org JobPosting, for Google's job search. Undefined when
 * the posting can't be complete and honest: closed, no company named, or
 * neither a place nor remote work.
 */
export const jobPosting = (job: PostingInput): JsonLd | undefined => {
  const remote =
    job.remote === 'remote_region' || job.remote === 'remote_global';
  if (job.closed || !job.company || (!job.location && !remote))
    return undefined;
  const posted = new Date(job.postedAt);
  if (Number.isNaN(posted.getTime())) return undefined;
  const pay =
    job.salaryMin !== null || job.salaryMax !== null
      ? {
          '@type': 'MonetaryAmount',
          currency: 'USD',
          value: {
            '@type': 'QuantitativeValue',
            ...(job.salaryMin !== null ? { minValue: job.salaryMin } : {}),
            ...(job.salaryMax !== null ? { maxValue: job.salaryMax } : {}),
            unitText: 'YEAR',
          },
        }
      : undefined;
  return {
    '@context': context,
    '@type': 'JobPosting',
    title: job.title,
    description: job.post.map((p) => `<p>${escapeHtml(p)}</p>`).join(''),
    datePosted: posted.toISOString(),
    validThrough: new Date(posted.getTime() + OPEN_DAYS * DAY).toISOString(),
    hiringOrganization: { '@type': 'Organization', name: job.company },
    identifier: {
      '@type': 'PropertyValue',
      name: 'Hacker News',
      value: String(job.id),
    },
    url: absolute(`/jobs/${job.id}`),
    directApply: false,
    ...(job.location
      ? {
          jobLocation: {
            '@type': 'Place',
            address: {
              '@type': 'PostalAddress',
              addressLocality: job.location,
            },
          },
        }
      : {}),
    ...(remote ? { jobLocationType: 'TELECOMMUTE' } : {}),
    ...(remote && places(job.remoteRegions).length > 0
      ? { applicantLocationRequirements: places(job.remoteRegions) }
      : {}),
    ...(EMPLOYMENT[job.employmentType]
      ? { employmentType: EMPLOYMENT[job.employmentType] }
      : {}),
    ...(pay ? { baseSalary: pay } : {}),
  };
};
