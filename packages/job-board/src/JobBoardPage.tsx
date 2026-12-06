import { RegistryProvider } from '@effect/atom-react';
import { Button, Container, Hero, Section, Text } from '@jsonresume/ui';
import type { JobBoard } from '@repo/api';
import { useSignedInHint } from '@repo/api-client';
import { hnUrl } from './format';
import { CountryHint } from './CountryHint';
import { JobCard } from './JobCard';
import { JobFilterBar, useFilteredJobs } from './JobFilters';
import { JobList } from './JobList';
import { rankClicked, useBoardTracking } from './boardTracking';

export interface JobLinks {
  /** A job's page. */
  job: (id: number) => string;
  /** Jobs ranked against your resume (signs in first if needed). */
  matches: string;
  /** Hiring trends across every thread. */
  trends?: string;
}

/**
 * Where ranking takes a visitor: their ranked jobs, or for someone not
 * signed in, sign-up on the way there. It sent everyone to sign-in, where
 * 25 visitors without an account stopped in two weeks (2026-12-03).
 */
export const rankHref = (matches: string, signedIn: boolean) =>
  signedIn ? matches : `/signup?next=${encodeURIComponent(matches)}`;

function Board({
  board,
  links,
  country,
}: {
  board: JobBoard;
  links: JobLinks;
  country: string | undefined;
}) {
  const jobs = useFilteredJobs(board.jobs);
  const opened = useBoardTracking(jobs.length);
  return (
    <>
      <JobFilterBar resultCount={jobs.length} />
      <CountryHint country={country} />
      <div onClickCapture={opened}>
        <JobList
          jobs={jobs}
          renderJob={(job) => <JobCard job={job} href={links.job(job.id)} />}
        />
      </div>
    </>
  );
}

/** /jobs: every open role from Hacker News, searchable. */
export function JobBoardPage({
  board,
  links,
  country,
}: {
  board: JobBoard;
  links: JobLinks;
  /** The visitor's country, to suggest the country filter. */
  country?: string | undefined;
}) {
  const signedIn = useSignedInHint();
  return (
    <>
      <Hero
        size="compact"
        align="start"
        eyebrow="Jobs"
        title={`${board.jobs.length} open roles from Hacker News`}
        lede={
          <>
            Every post in{' '}
            {board.thread ? (
              <a href={hnUrl(board.thread.id)}>
                {board.thread.title.replace(/^Ask HN: /, '')}
              </a>
            ) : (
              '“Who is hiring?”'
            )}{' '}
            and the month before, read and tidied each day. A role reposted
            month after month shows once.
            {links.trends && (
              <>
                {' '}
                <a href={links.trends}>See how hiring is trending</a>.
              </>
            )}
          </>
        }
        actions={
          <Button asChild variant="primary">
            <a
              href={rankHref(links.matches, signedIn)}
              onClick={() => rankClicked(signedIn)}
            >
              Rank them against my resume
            </a>
          </Button>
        }
      />
      <Section spacing="lg">
        <Container size="wide">
          {/* Filter atoms load Effect's runtime on this page only. */}
          <RegistryProvider>
            <Board board={board} links={links} country={country} />
          </RegistryProvider>
          <Text tone="muted" size="sm">
            Posts belong to their authors on Hacker News; apply the way each
            post asks.
          </Text>
        </Container>
      </Section>
    </>
  );
}
