import { Card, Heading } from '@jsonresume/ui';
import type { JobSummary } from '@repo/api';
import { companyText, remoteText } from './format';
import * as s from './job.css';

/**
 * Open jobs at other companies whose posts read most like this one: for a
 * visitor who came for one post and finds it isn't theirs, or for a company
 * that isn't hiring (like its newest past role). Nothing shows when none is
 * close enough (see @repo/jobs similar.ts).
 */
export function SimilarJobs({
  jobs,
  jobHref,
  title = 'Similar jobs',
}: {
  jobs: ReadonlyArray<JobSummary>;
  jobHref: (id: number) => string;
  title?: string;
}) {
  if (jobs.length === 0) return null;
  return (
    <Card tone="raised" className={s.prepare}>
      <Heading level={2} size="group" id="similar-jobs">
        {title}
      </Heading>
      <ul className={s.similar} aria-labelledby="similar-jobs">
        {jobs.map((job) => (
          <li key={job.id}>
            <a href={jobHref(job.id)} data-action="similar">
              {job.title}
            </a>
            <span className={s.similarMeta}>
              {[companyText(job.company), job.location ?? remoteText(job)]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
