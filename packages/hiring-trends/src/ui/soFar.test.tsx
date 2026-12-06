import { describe, expect, it } from 'vitest';
import { hiringTrends } from '../overview';
import { seekersSoFar } from './SoFar';

const base = hiringTrends([], 0, new Date('2026-12-06'));
const withHistory = (seekers: ReadonlyArray<[string, number | null]>) => ({
  ...base,
  history: seekers.map(([month, n]) => ({ month, jobs: 200, seekers: n })),
});

describe('seekersSoFar', () => {
  it('says when the newest thread already has more people than any month', () => {
    expect(
      seekersSoFar(
        withHistory([
          ['2011-04', null],
          ['2014-03', 80],
          ['2026-11', 632],
          ['2026-12', 1660],
        ])
      )
    ).toBe(
      '1,660 people have posted that they’re looking for work, already more than in any month since 2014.'
    );
  });

  it('otherwise compares with all of last month', () => {
    expect(
      seekersSoFar(
        withHistory([
          ['2014-03', 80],
          ['2026-11', 632],
          ['2026-12', 400],
        ])
      )
    ).toBe(
      '400 people have posted that they’re looking for work, against 632 in all of Nov 2026.'
    );
  });

  it('needs a month to compare with', () => {
    expect(seekersSoFar(withHistory([['2026-12', 10]]))).toBeNull();
  });
});
