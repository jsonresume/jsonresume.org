import type { SeekerShift, SeekersSince } from '@repo/api';
import { skillName } from '@repo/jobs';
import { MIN_YEAR_SEEKERS, type SeekerYear } from './seekerYears';

/** Skills listed by fewer seekers than this in both years are left out. */
const MIN_LISTING = 30;
const SHIFTS = 10;

const ratio = (n: number, of: number) => (of > 0 ? n / of : 0);

/**
 * The long view of people seeking work: what they say on each template
 * line, year by year, and the skills whose share moved most from the first
 * year to the latest. `tracked` keys have a skill page.
 */
export function seekersSince(
  all: ReadonlyArray<SeekerYear>,
  tracked: ReadonlySet<string>
): SeekersSince | null {
  const years = all.filter((y) => y.seekers >= MIN_YEAR_SEEKERS);
  const first = years[0];
  const last = years[years.length - 1];
  if (!first || !last || first === last) return null;
  const keys = new Set([...first.skills.keys(), ...last.skills.keys()]);
  const shifts: SeekerShift[] = [...keys]
    .filter(
      (key) =>
        (first.skills.get(key) ?? 0) >= MIN_LISTING ||
        (last.skills.get(key) ?? 0) >= MIN_LISTING
    )
    .map((key) => ({
      key,
      name: skillName(key),
      from: ratio(first.skills.get(key) ?? 0, first.seekers),
      to: ratio(last.skills.get(key) ?? 0, last.seekers),
      tracked: tracked.has(key),
    }));
  const by = (sign: 1 | -1) =>
    shifts
      .filter((s) => sign * (s.to - s.from) > 0)
      .sort(
        (a, b) =>
          sign * (b.to - b.from - (a.to - a.from)) ||
          a.key.localeCompare(b.key, 'en')
      )
      .slice(0, SHIFTS);
  return {
    from: first.year,
    to: last.year,
    years: years.map((y) => ({
      year: y.year,
      seekers: y.seekers,
      onsiteOnly: ratio(y.onsiteOnly, y.remoteStated),
      relocate: ratio(y.relocate, y.relocateStated),
      outsideUs: ratio(y.placed - y.inUs, y.placed),
    })),
    rising: by(1),
    falling: by(-1),
  };
}
