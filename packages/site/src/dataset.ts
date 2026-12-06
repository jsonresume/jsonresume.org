import { siteUrl } from './links';
import type { JsonLd } from './structuredData';

/** What dataset reads from a trends page. */
export interface DatasetInput {
  name: string;
  /** 50 to 5,000 characters, as Google's Dataset Search asks. */
  description: string;
  /** The page, "/jobs/trends/rust". */
  path: string;
  /** Its data as JSON, "/api/trends/skills/rust". */
  apiPath: string;
  /** The months covered, "2011-04" to "2026-11". */
  from: string;
  to: string;
  /** When the figures were last computed (ISO), when known. */
  updatedAt?: string;
  keywords: ReadonlyArray<string>;
}

/**
 * A trends page as a schema.org Dataset, for Google's Dataset Search: the
 * page, its JSON in the open API, the months it covers, and its source,
 * Hacker News' monthly hiring threads.
 */
export const dataset = (data: DatasetInput): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'Dataset',
  name: data.name,
  description: data.description,
  url: `${siteUrl}${data.path}`,
  keywords: data.keywords,
  isAccessibleForFree: true,
  creator: { '@type': 'Organization', name: 'JSON Resume', url: siteUrl },
  temporalCoverage: `${data.from}/${data.to}`,
  ...(data.updatedAt ? { dateModified: data.updatedAt } : {}),
  isBasedOn: 'https://news.ycombinator.com/submitted?id=whoishiring',
  distribution: [
    {
      '@type': 'DataDownload',
      encodingFormat: 'application/json',
      contentUrl: `${siteUrl}${data.apiPath}`,
    },
  ],
});
