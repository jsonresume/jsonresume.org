import { useAtomSet } from '@effect/atom-react';
import { Callout, Skeleton, Stack } from '@jsonresume/ui';
import type { DecidedJob, JobDecisions, JobMark } from '@repo/api';
import { markJobAtom } from '@repo/api-client';
import { JobFilterBar, JobList, useFilteredJobs } from '@repo/job-board';
import { useMemo, useState } from 'react';
import { DecisionCard } from './DecisionCard';
import { jobsEvent, verdicts } from './labels';
import type { MarkChange } from './MarkActions';
import { Suggestions } from './Suggestions';
import { WeeklyEmailOffer } from './WeeklyEmailOffer';
import { inView, isVerdict, VerdictTabs, type View } from './VerdictTabs';
import { Wants } from './Wants';
import { WantsOffer } from './WantsOffer';

/** The first verdict with jobs in it, else apply. */
const firstView = (jobs: ReadonlyArray<DecidedJob>): View =>
  (['apply', 'stretch', 'skip'] as const).find(
    (v) => inView(jobs, v).length > 0
  ) ?? 'apply';

const waitingText = {
  jobs: 'the AI is still reading the newest posts against your resume',
  resume: 'your resume is still being read for its skills',
};

/** "The AI is still reading …, and your resume …." */
const waitingLine = (waiting: JobDecisions['waitingFor']) => {
  const line = waiting.map((w) => waitingText[w]).join(', and ');
  return `${line.charAt(0).toUpperCase()}${line.slice(
    1
  )}. Decisions sharpen in a moment.`;
};

/**
 * The decisions: what they want, suggestions from their marks, the verdict
 * tabs and the jobs in the one chosen. Marks show at once; the decisions
 * catch up on the next load.
 */
export function Decided({ result }: { result: JobDecisions }) {
  const mark = useAtomSet(markJobAtom, { mode: 'promiseExit' });
  const [overrides, setOverrides] = useState(new Map<number, JobMark | null>());
  const jobs = useMemo(
    () =>
      result.jobs.map((job) =>
        overrides.has(job.id)
          ? { ...job, mark: overrides.get(job.id) ?? null }
          : job
      ),
    [result.jobs, overrides]
  );
  // Until they pick a tab, the first with jobs in it: decisions sharpen
  // while the models work, and a first look had nothing but skips.
  const [picked, setPicked] = useState<View | null>(null);
  const view = picked ?? firstView(result.jobs);
  const listed = useMemo(() => inView(jobs, view), [jobs, view]);
  const shown = useFilteredJobs(listed);

  const onView = (next: View) => {
    setPicked(next);
    jobsEvent('jobs_view_changed', {
      view: next,
      count: inView(jobs, next).length,
    });
  };
  const onMark = (job: DecidedJob) => (change: MarkChange) => {
    setPicked(view);
    setOverrides((prev) => new Map(prev).set(job.id, change.mark));
    void mark({
      params: { id: job.id },
      payload: {
        mark: change.mark,
        ...(change.reason && { reason: change.reason }),
        source: 'jobs',
        position: shown.indexOf(job),
      },
    });
  };

  return (
    <Stack gap={4}>
      <Wants preferences={result.preferences} stated={result.stated} />
      <Suggestions
        suggestions={result.suggestions}
        preferences={result.preferences}
      />
      {deciding(result) ? (
        <Stack gap={3} aria-busy="true" aria-label="Deciding jobs">
          <Callout tone="note" title="Reading the jobs against your resume">
            The first time takes a minute or two. Jobs worth applying for show
            here as soon as they’re decided.
          </Callout>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height="9rem" />
          ))}
        </Stack>
      ) : (
        <Listed
          jobs={jobs}
          result={result}
          view={view}
          onView={onView}
          shown={shown}
          onMark={onMark}
        />
      )}
    </Stack>
  );
}

/**
 * Still deciding, with nothing to apply for or stretch to yet: before the
 * model reads them, every job looked like a skip, and first visits left
 * there (2026-12-02).
 */
const deciding = (result: JobDecisions) =>
  result.waitingFor.length > 0 &&
  result.counts.apply + result.counts.stretch === 0 &&
  result.jobs.every((j) => j.mark === null);

/** The verdict tabs, and the jobs in the one chosen. */
function Listed({
  jobs,
  result,
  view,
  onView,
  shown,
  onMark,
}: {
  jobs: ReadonlyArray<DecidedJob>;
  result: JobDecisions;
  view: View;
  onView: (next: View) => void;
  shown: ReadonlyArray<DecidedJob>;
  onMark: (job: DecidedJob) => (change: MarkChange) => void;
}) {
  return (
    <>
      <VerdictTabs
        jobs={jobs}
        sent={result.jobs}
        counts={result.counts}
        view={view}
        onView={onView}
      />
      {result.waitingFor.length > 0 ? (
        <Callout tone="note" title="Still deciding">
          {waitingLine(result.waitingFor)}
        </Callout>
      ) : null}
      <JobFilterBar resultCount={shown.length} />
      <JobList
        jobs={shown}
        label={isVerdict(view) ? `${verdicts[view].label} jobs` : 'Marked jobs'}
        empty={
          isVerdict(view)
            ? view === 'apply'
              ? 'Nothing to apply for yet. Look at your stretches, or loosen what you want.'
              : 'Nothing here.'
            : 'Nothing marked like this yet.'
        }
        renderJob={(job) => (
          <DecisionCard
            job={job}
            position={shown.indexOf(job)}
            view={view}
            onMark={onMark(job)}
          />
        )}
      />
      {/* After the list, once they've seen what it holds: at the top, 30
          showings in three weeks got no answer either way (2026-12-09). */}
      {(view === 'apply' || view === 'stretch') && shown.length > 0 ? (
        result.stated ? (
          <WeeklyEmailOffer
            preferences={result.preferences}
            waiting={result.counts.apply + result.counts.stretch}
          />
        ) : (
          <WantsOffer
            preferences={result.preferences}
            waiting={result.counts.apply + result.counts.stretch}
          />
        )
      ) : null}
    </>
  );
}
