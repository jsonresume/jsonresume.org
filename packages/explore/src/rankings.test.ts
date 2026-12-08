import { describe, expect, it } from 'vitest';
import type { Ranking } from './page';
import { rankingCache } from './rankings';

const ranking = (query: string): Ranking => ({
  query,
  terms: [],
  ranked: [],
  partial: false,
  suggestion: undefined,
});

describe('rankingCache', () => {
  it('ranks a query once however many pages are read', () => {
    const asked: string[] = [];
    const rankingFor = rankingCache((q) => (asked.push(q), ranking(q)));
    const first = rankingFor('react');
    expect(rankingFor(' react ')).toBe(first);
    expect(asked).toEqual(['react']);
  });

  it('lets the least recently asked query go first', () => {
    const asked: string[] = [];
    const rankingFor = rankingCache((q) => (asked.push(q), ranking(q)), 2);
    rankingFor('a');
    rankingFor('b');
    rankingFor('a');
    rankingFor('c');
    rankingFor('a');
    rankingFor('b');
    expect(asked).toEqual(['a', 'b', 'c', 'b']);
  });
});
