import type { MentionShift, MentionsSince } from '@repo/api';
import { skillName } from '@repo/jobs';
import { KEYWORDS } from './keywords';
import { MIN_YEAR_POSTS, type MentionYear } from './mentionYears';

const SHIFTS = 10;
/** Charted (the chart takes two series): the biggest riser and fader. */
const LINES = 1;
/** A rise must reach this share now; a fade must have peaked at this. */
const MIN_SHARE = 0.02;
const MIN_PEAK = 0.04;

/**
 * Job posts since 2011 by the skills they name: those named by the most
 * more posts than in the first year, and those furthest below their peak.
 * Only skills the keywords cover; `tracked` keys have a skill page.
 */
export function mentionsSince(
  all: ReadonlyArray<MentionYear>,
  tracked: ReadonlySet<string>
): MentionsSince | null {
  const years = all.filter((y) => y.posts >= MIN_YEAR_POSTS);
  const first = years[0];
  const last = years[years.length - 1];
  if (!first || !last || first === last) return null;
  const share = (y: MentionYear, key: string) =>
    (y.skills.get(key) ?? 0) / y.posts;
  const shifts: MentionShift[] = KEYWORDS.map(({ key }) => {
    const top = years.reduce((a, b) => (share(b, key) > share(a, key) ? b : a));
    return {
      key,
      name: skillName(key),
      from: share(first, key),
      to: share(last, key),
      peak: share(top, key),
      peakYear: top.year,
      tracked: tracked.has(key),
    };
  });
  const rising = shifts
    .filter((s) => s.to >= MIN_SHARE && s.to > s.from)
    .sort(
      (a, b) =>
        b.to - b.from - (a.to - a.from) || a.key.localeCompare(b.key, 'en')
    )
    .slice(0, SHIFTS);
  const faded = shifts
    .filter(
      (s) => s.peak >= MIN_PEAK && s.peakYear !== last.year && s.to < s.peak
    )
    .sort(
      (a, b) =>
        b.peak - b.to - (a.peak - a.to) || a.key.localeCompare(b.key, 'en')
    )
    .slice(0, SHIFTS);
  return {
    from: first.year,
    to: last.year,
    years: years.map((y) => ({ year: y.year, posts: y.posts })),
    rising,
    faded,
    lines: [
      ...rising.slice(0, LINES),
      ...faded.filter((s) => !rising.includes(s)).slice(0, LINES),
    ].map((s) => ({
      key: s.key,
      name: s.name,
      shares: years.map((y) => share(y, s.key)),
    })),
  };
}
