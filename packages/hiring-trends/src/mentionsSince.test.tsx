// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { mentionsSince } from './mentionsSince';
import type { MentionYear } from './mentionYears';
import { hiringTrends } from './overview';
import { MentionsSince } from './ui/MentionsSince';

afterEach(cleanup);

const year = (
  y: string,
  posts: number,
  skills: Record<string, number>
): MentionYear => ({ year: y, posts, skills: new Map(Object.entries(skills)) });

// TypeScript arrives; jQuery peaks in 2012 and fades; Python holds.
const years = [
  year('2011', 1000, { jquery: 80, python: 200 }),
  year('2012', 1000, { jquery: 100, python: 200 }),
  year('2013', 100, { jquery: 90, typescript: 90 }),
  year('2020', 1000, { jquery: 10, typescript: 150, python: 210 }),
  year('2026', 1000, { typescript: 230, python: 250, javascript: 40 }),
];

describe('mentionsSince', () => {
  it('ranks what rose since the first year and what fell from its peak', () => {
    const since = mentionsSince(years, new Set(['typescript']));
    // 2013 has too few posts to count.
    expect(since?.years.map((y) => y.year)).toEqual([
      '2011',
      '2012',
      '2020',
      '2026',
    ]);
    expect(since?.rising.map((s) => [s.name, s.from, s.to])).toEqual([
      ['TypeScript', 0, 0.23],
      ['Python', 0.2, 0.25],
      ['JavaScript', 0, 0.04],
    ]);
    expect(since?.faded.map((s) => [s.name, s.peak, s.peakYear, s.to])).toEqual(
      [['jQuery', 0.1, '2012', 0]]
    );
    expect(since?.rising[0]?.tracked).toBe(true);
    expect(since?.lines.map((l) => [l.key, l.shares])).toEqual([
      ['typescript', [0, 0, 0.15, 0.23]],
      ['python', [0.2, 0.2, 0.21, 0.25]],
      ['jquery', [0.08, 0.1, 0.01, 0]],
    ]);
  });

  it('needs two years to compare', () => {
    expect(mentionsSince(years.slice(0, 1), new Set())).toBeNull();
  });

  it('says what rose and what faded, linking tracked skills', () => {
    const trends = {
      ...hiringTrends([], 0, new Date(0)),
      mentionsSince: mentionsSince(years, new Set(['typescript'])),
    };
    render(
      <MentionsSince trends={trends} skillHref={(k) => `/jobs/trends/${k}`} />
    );
    expect(
      screen.getByRole('heading', { name: 'Skills in job posts since 2011' })
    ).toBeInTheDocument();
    expect(screen.getByText(/went from/)).toHaveTextContent(
      'TypeScript went from 0% of “Who is hiring?” posts in 2011 to 23% in 2026. jQuery, named in 10% of them in 2012, is down to 0%.'
    );
    expect(screen.getByRole('link', { name: /TypeScript/ })).toHaveAttribute(
      'href',
      '/jobs/trends/typescript'
    );
    expect(screen.getByText(/posts\), so a post/)).toHaveTextContent(
      '(4,000 posts)'
    );
  });
});
