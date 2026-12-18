import { useAtomSet, useAtomValue } from '@effect/atom-react';
import { Button } from '@jsonresume/ui';
import type { JobSummary } from '@repo/api';
import { useMemo } from 'react';
import {
  jobFiltersAtom,
  jobIndustryAtom,
  jobOpenToAtom,
  jobPayAtom,
  jobQueryAtom,
  jobSeniorityAtom,
  jobWhereAtom,
} from './atoms';
import * as s from './board.css';
import { loosened } from './boardTracking';
import { type JobFilters, loosenings } from './filters';
import { filterLabel } from './options';

/**
 * What the board says when nothing matches: the filters to take away, one
 * at a time, each with how many jobs that brings back.
 */
export function NoMatches({ jobs }: { jobs: ReadonlyArray<JobSummary> }) {
  const filters = useAtomValue(jobFiltersAtom);
  const setQuery = useAtomSet(jobQueryAtom);
  const setWhere = useAtomSet(jobWhereAtom);
  const setLevel = useAtomSet(jobSeniorityAtom);
  const setPay = useAtomSet(jobPayAtom);
  const setOpenTo = useAtomSet(jobOpenToAtom);
  const setIndustry = useAtomSet(jobIndustryAtom);
  const clear: Record<keyof JobFilters, () => void> = {
    query: () => setQuery(''),
    where: () => setWhere(null),
    seniority: () => setLevel(null),
    minSalary: () => setPay(null),
    openTo: () => setOpenTo(null),
    industry: () => setIndustry(null),
  };
  const ways = useMemo(
    () => loosenings(jobs, filters).slice(0, 3),
    [jobs, filters]
  );
  if (ways.length === 0) return <>Try fewer filters, or another word.</>;
  return (
    <>
      Take one filter away:
      <div className={s.loosen}>
        {ways.map(({ key, total }) => (
          <Button
            key={key}
            variant="secondary"
            size="sm"
            onClick={() => {
              loosened(key, total);
              clear[key]();
            }}
          >
            Without {filterLabel(key, filters)}: {total}{' '}
            {total === 1 ? 'job' : 'jobs'}
          </Button>
        ))}
      </div>
    </>
  );
}
