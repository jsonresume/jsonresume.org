import type { SeekerPost } from './supply';

/** A year of "Who wants to be hired?" posts: how many, and each skill's count. */
export interface SeekerYear {
  year: string;
  seekers: number;
  skills: ReadonlyMap<string, number>;
  /** Posts answering each template line, and how. */
  remoteStated: number;
  onsiteOnly: number;
  relocateStated: number;
  relocate: number;
  placed: number;
  inUs: number;
}

type Counts = Omit<SeekerYear, 'year' | 'skills'> & {
  skills: Map<string, number>;
};
const empty = (): Counts => ({
  seekers: 0,
  skills: new Map(),
  remoteStated: 0,
  onsiteOnly: 0,
  relocateStated: 0,
  relocate: 0,
  placed: 0,
  inUs: 0,
});

/**
 * Years with fewer posts than this are left off the long view: a share of
 * a few dozen posts is noise. (Every year since 2014 has had 900+.)
 */
export const MIN_YEAR_SEEKERS = 300;

/** Seekers by year, oldest first: the long view, back to July 2014. */
export function seekerYears(
  seekers: ReadonlyArray<SeekerPost>
): ReadonlyArray<SeekerYear> {
  const years = new Map<string, Counts>();
  for (const s of seekers) {
    const year = s.month.slice(0, 4);
    const y = years.get(year) ?? empty();
    y.seekers += 1;
    for (const key of s.skills) y.skills.set(key, (y.skills.get(key) ?? 0) + 1);
    if (s.remote !== 'unspecified') y.remoteStated += 1;
    if (s.remote === 'no') y.onsiteOnly += 1;
    if (s.relocate !== 'unspecified') y.relocateStated += 1;
    if (s.relocate === 'yes') y.relocate += 1;
    if (s.country !== null) y.placed += 1;
    if (s.country === 'US') y.inUs += 1;
    years.set(year, y);
  }
  return [...years]
    .sort(([a], [b]) => a.localeCompare(b, 'en'))
    .map(([year, y]) => ({ year, ...y }));
}

/**
 * The share of each year's seekers listing `key`, oldest first: of every
 * seeker post, as the monthly line, so the two read alike.
 */
export const skillSeekerYears = (
  years: ReadonlyArray<SeekerYear>,
  key: string
) =>
  years
    .filter((y) => y.seekers >= MIN_YEAR_SEEKERS)
    .map((y) => {
      const listing = y.skills.get(key) ?? 0;
      return { year: y.year, seekers: listing, share: listing / y.seekers };
    });
