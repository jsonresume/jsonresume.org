import { Card, Heading, Text } from '@jsonresume/ui';
import type { Job } from '@repo/api';
import * as s from './job.css';

const API = '/api';

/**
 * The company link's words: "Other jobs at X" only when its page lists one
 * besides this post; "X on the board" for a page of this post or past ones.
 * Unknown counts (older callers) read as before.
 */
const companyLink = (job: Job, company: string) => {
  const others =
    job.companyOpen === undefined ? 1 : job.companyOpen - (job.closed ? 0 : 1);
  return others > 0 ? `Other jobs at ${company}` : `${company} on the board`;
};

/**
 * Where else this job leads: the company's page on the board, and the job
 * and its company as JSON Resume documents for other tools. No company
 * links when its page would be a 404 (every post of it removed).
 */
export function JobLinks({ job, boardHref }: { job: Job; boardHref: string }) {
  const company = job.company.trim();
  // Without a slug the link searches the board, which always answers.
  const page = !job.companySlug || job.companyPage !== false;
  return (
    <Card tone="raised" className={s.prepare}>
      <Heading level={2} size="group">
        More
      </Heading>
      {company && page && (
        <a
          data-action="company"
          href={
            job.companySlug
              ? `${boardHref}/companies/${job.companySlug}`
              : `${boardHref}?q=${encodeURIComponent(company)}`
          }
        >
          {companyLink(job, company)}
        </a>
      )}
      <Text size="sm" tone="muted">
        For other tools, as JSON Resume documents:
      </Text>
      <a href={`${API}/jobs/${job.id}/document`} data-action="job-json">
        This job (job.json)
      </a>
      {job.companySlug && page && (
        <a
          href={`${API}/companies/${job.companySlug}/document`}
          data-action="company-json"
        >
          The company (company.json)
        </a>
      )}
    </Card>
  );
}
