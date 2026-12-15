import { Callout } from '@jsonresume/ui';
import type { Job } from '@repo/api';

/** "5 open jobs like it", "one open job like it". */
const likeIt = (n: number) =>
  n === 1 ? 'one open job like it' : `${n} open jobs like it`;

/**
 * On a post that is off the board, the next steps in the notice itself:
 * search visitors to posts over 62 days old moved on 6% of the time (2 of
 * 32, 14 days to 2026-12-15) against 27% for open ones, with the similar
 * jobs only in the sidebar, below the post on phones.
 */
export function ClosedNotice({
  job,
  boardHref,
  similar,
}: {
  job: Job;
  boardHref: string;
  similar: number;
}) {
  const company = job.company.trim();
  const companyHref = job.companySlug
    ? `${boardHref}/companies/${job.companySlug}`
    : `${boardHref}?q=${encodeURIComponent(company)}`;
  return (
    <Callout tone="warning" title="No longer on the board">
      This post is from an older thread, a newer post replaced it, or its author
      removed it. The company may still be hiring
      {company ? (
        <>
          : see{' '}
          <a href={companyHref} data-action="notice-company">
            other jobs at {company}
          </a>
        </>
      ) : null}
      {similar > 0 ? (
        <>
          {company ? ', or ' : '. See '}
          <a href="#similar-jobs" data-action="notice-similar">
            {likeIt(similar)}
          </a>
        </>
      ) : null}
      .
    </Callout>
  );
}
