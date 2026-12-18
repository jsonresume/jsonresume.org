import { useAtomValue } from '@effect/atom-react';
import { track, trackLeaving } from '@repo/posthog/browser';
import { useEffect, type MouseEvent } from 'react';
import { jobFiltersAtom } from './atoms';

/** How long the filters must stay put before they count, so typing is one event. */
const SETTLE_MS = 1000;

const JOB_PATH = /^\/jobs\/\d+$/;

/**
 * What /jobs tracks, to see whether its visitors find a role (about 60 a
 * week, and nothing said what they looked for): each settled set of
 * filters with how many jobs it left (whether there were search words,
 * never the words), and each job opened, by its place in the list.
 */
export function useBoardTracking(results: number) {
  const { query, where, seniority, minSalary, openTo, industry } =
    useAtomValue(jobFiltersAtom);
  const searched = query.trim().length > 0;
  useEffect(() => {
    if (
      !searched &&
      !where &&
      !seniority &&
      minSalary === null &&
      !openTo &&
      !industry
    )
      return;
    const timer = setTimeout(
      () =>
        track('jobs_filtered', {
          searched,
          where,
          seniority,
          minSalary,
          // The country picked in "Open to people in" (an ISO code).
          openTo,
          // The industry picked (a sector key).
          industry,
          results,
        }),
      SETTLE_MS
    );
    return () => clearTimeout(timer);
  }, [query, searched, where, seniority, minSalary, openTo, industry, results]);

  return (event: MouseEvent<HTMLElement>) => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest('a');
    const href = link?.getAttribute('href') ?? '';
    if (!link || !JOB_PATH.test(href)) return;
    const jobs = [...event.currentTarget.querySelectorAll('a')].filter((a) =>
      JOB_PATH.test(a.getAttribute('href') ?? '')
    );
    // By beacon: the link leaves the page (#1064).
    trackLeaving('jobs_board_action', {
      action: 'open-job',
      position: jobs.indexOf(link) + 1,
      filtered:
        searched ||
        !!where ||
        !!seniority ||
        minSalary !== null ||
        !!openTo ||
        !!industry,
    });
  };
}

/** The board's call to rank every job against your resume (a link: by beacon). */
export const rankClicked = (signedIn: boolean) =>
  trackLeaving('jobs_board_action', { action: 'rank', signedIn });

/** The board's feed link, with or without filters (a link: by beacon). */
export const feedClicked = (filtered: boolean) =>
  trackLeaving('jobs_board_action', { action: 'feed', filtered });

/**
 * A filter taken away from a search that found nothing, and how many jobs
 * that brought back (NoMatches): which filters strand people.
 */
export const loosened = (filter: string, results: number) =>
  track('jobs_board_action', { action: 'loosen', filter, results });
