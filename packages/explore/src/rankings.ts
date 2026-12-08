import type { Ranking } from './page';

/**
 * Keeps the rankings of the last `size` queries made of one index, so
 * paging through a search ranks it once rather than for every page (a
 * search is 40–80ms; one reader of 140 pages ranked the same query 140
 * times). The least recently asked go first. Made anew with each index,
 * so a ranking never outlives the resumes it ranked.
 */
export const rankingCache = (rank: (query: string) => Ranking, size = 100) => {
  const kept = new Map<string, Ranking>();
  return (query: string): Ranking => {
    const key = query.trim();
    const hit = kept.get(key);
    if (hit) {
      kept.delete(key);
      kept.set(key, hit);
      return hit;
    }
    const ranking = rank(key);
    kept.set(key, ranking);
    const oldest = kept.keys().next().value;
    if (kept.size > size && oldest !== undefined) kept.delete(oldest);
    return ranking;
  };
};
