import type { HiringMonth } from '@repo/api';
import { cardHtml, monthName, type CardStat } from './cardShell';
import { againstUsual } from './ui/format';

/** "−12% on November", or nothing without a month before to compare. */
const change = (now: number, before: number | undefined, month: string) => {
  if (!before) return undefined;
  const d = Math.round(((now - before) / before) * 100);
  return `${d > 0 ? '+' : d < 0 ? '−' : '±'}${Math.abs(d)}% on ${
    monthName(month).split(' ')[0]
  }`;
};

/**
 * A month page's card: its job posts, companies and people seeking work
 * (against the month before once it is complete), and the skills asked for
 * most. A month still taking posts says how far in it is instead.
 */
export function monthCardHtml(m: HiringMonth, path: string): string {
  const { figures: f, previous: p } = m;
  const live = m.day !== null;
  const vs = (now: number, before: number | undefined) =>
    live || !p ? undefined : change(now, before, p.month);
  const posts = vs(f.posts, p?.posts);
  const stats: CardStat[] = [
    {
      value: String(f.posts),
      label: 'job posts',
      ...(live
        ? {
            note:
              m.pace === null
                ? `${m.day} ${m.day === 1 ? 'day' : 'days'} in, still open`
                : `${m.day} ${m.day === 1 ? 'day' : 'days'} in; ${
                    m.pace
                  } usually by now`,
          }
        : posts
        ? { note: posts }
        : {}),
    },
    {
      value: String(f.companies),
      label: 'companies hiring',
      ...(f.newCompanies === null
        ? {}
        : { note: `${f.newCompanies} for the first time` }),
    },
  ];
  if (f.seekers !== null) {
    const seekers = m.seekersPace
      ? againstUsual(m.seekersPace).replace(' by this day', ' by now')
      : vs(f.seekers, p?.seekers ?? undefined);
    stats.push({
      value: String(f.seekers),
      label: 'people seeking work',
      ...(seekers ? { note: seekers } : {}),
    });
  }
  const skills = m.skills.slice(0, 6).map((k) => k.name);
  return cardHtml({
    // Short enough that the month and year are never cut off.
    title: `HN “Who is hiring?”, ${monthName(m.month)}`,
    stats,
    series: [],
    span: monthName(m.month),
    url: `jsonresume.org${path}`,
    line: skills.length
      ? `Asked for most: ${skills.join(', ')}`
      : 'No posts read yet',
  });
}
