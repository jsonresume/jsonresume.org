import { Callout } from '@jsonresume/ui';
import type { Job } from '@repo/api';

/** "5 open jobs like it", "one open job like it". */
const likeIt = (n: number) =>
  n === 1 ? 'one open job like it' : `${n} open jobs like it`;

/** "its open job", "its 3 open jobs". */
const itsOpen = (n: number) =>
  n === 1 ? 'its open job' : `its ${n} open jobs`;

/**
 * On a post that is off the board, the next steps in the notice itself.
 * The company link only when its page lists open jobs: of 67 closed posts
 * search visitors landed on (14 days to 2026-12-17), none of the companies
 * had one, so "other jobs at X" led to a page saying it is not hiring; and
 * a third had no similar job, so the board is always offered.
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
  // companyOpen is 0 for a post without a company page (no slug).
  const open = company && job.companySlug ? job.companyOpen ?? 0 : 0;
  const board = (
    <a href={boardHref} data-action="notice-board">
      {similar > 0 ? 'every open job' : 'the open jobs'}
    </a>
  );
  return (
    <Callout tone="warning" title="No longer on the board">
      This post is from an older thread, a newer post replaced it, or its author
      removed it.{' '}
      {open > 0 ? (
        <>
          {company} is still hiring: see{' '}
          <a
            href={`${boardHref}/companies/${job.companySlug}`}
            data-action="notice-company"
          >
            {itsOpen(open)}
          </a>
          .{' '}
        </>
      ) : null}
      {similar > 0 ? (
        <>
          See{' '}
          <a href="#similar-jobs" data-action="notice-similar">
            {likeIt(similar)}
          </a>
          , or {board}.
        </>
      ) : (
        <>Browse {board}.</>
      )}
    </Callout>
  );
}
