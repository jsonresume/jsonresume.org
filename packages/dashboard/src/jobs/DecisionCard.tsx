import { Badge, Stack } from '@jsonresume/ui';
import type { DecidedJob } from '@repo/api';
import { JobCard } from '@repo/job-board';
import { trackLeaving } from '@repo/posthog/browser';
import type { MouseEvent } from 'react';
import { Meters, Reasons } from './DecisionDetails';
import * as s from './decide.css';
import { verdicts } from './labels';
import { MarkActions, type MarkChange } from './MarkActions';

const badgeTone = {
  apply: 'success',
  stretch: 'info',
  skip: 'neutral',
  ruled_out: 'danger',
} as const;

/** Middle click, or a click with a key that opens a new tab or window. */
const newTab = (e: MouseEvent) =>
  e.type === 'auxclick' || e.metaKey || e.ctrlKey || e.shiftKey;

/**
 * A job with its decision: the verdict, how likely and how wanted, why, and
 * the marks. Opening it is tracked with where it sat in the list, by beacon:
 * the link leaves the page, and a third of opens went missing (29 in the
 * server log, 20 tracked, 14 days to 12-12). Middle clicks count too.
 */
export function DecisionCard({
  job,
  position,
  view,
  onMark,
}: {
  job: DecidedJob;
  position: number;
  view: string;
  onMark: (change: MarkChange) => void;
}) {
  const { verdict } = job.decision;
  const opened = (e: MouseEvent) => {
    const link = e.target instanceof Element ? e.target.closest('a') : null;
    if (link?.pathname !== `/jobs/${job.id}`) return;
    trackLeaving('job_opened', {
      job_id: job.id,
      verdict,
      position,
      view,
      chance: job.decision.chance,
      appeal: job.decision.appeal,
      newTab: newTab(e),
    });
  };
  return (
    <div
      className={s.card}
      onClickCapture={opened}
      onAuxClickCapture={(e) => {
        if (e.button === 1) opened(e);
      }}
    >
      <JobCard
        job={job}
        href={`/jobs/${job.id}`}
        note={<Reasons job={job} />}
        aside={
          <Stack gap={3}>
            <Badge tone={badgeTone[verdict]} className={s.verdictBadge}>
              {verdicts[verdict].label}
            </Badge>
            <Meters job={job} />
            <MarkActions mark={job.mark} title={job.title} onMark={onMark} />
          </Stack>
        }
      />
    </div>
  );
}
