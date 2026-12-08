import type { ExploreResults } from '@repo/api';
import { skillKey } from '@repo/jobs/skills';
import { wordsOf, type Entry } from './listing';
import { fit, type Term } from './spellings';
import type { suggestionFor } from './suggest';

export const PAGE_SIZE = 24;

/** A query ranked in full, before paging: what is worth keeping between pages. */
export interface Ranking {
  query: string;
  terms: ReadonlyArray<Term>;
  ranked: ReadonlyArray<Entry>;
  partial: boolean;
  suggestion: ReturnType<typeof suggestionFor>;
}

/** The listing with the skills a search matched shown first. */
const matchedFirst = (entry: Entry, terms: ReadonlyArray<Term>) => {
  if (terms.length === 0) return entry.listing;
  const hit = (skill: string) =>
    terms.some(
      (t) =>
        t.key === skillKey(skill) ||
        wordsOf(skill).some((w) => t.spellings.some((s) => fit(w, s) > 0))
    );
  const matched = entry.skills.filter(hit);
  if (matched.length === 0) return entry.listing;
  const rest = entry.listing.skills.filter((s) => !matched.includes(s));
  return { ...entry.listing, skills: [...matched, ...rest].slice(0, 8) };
};

/** One page of a ranking. */
export const pageOf = (
  { query, terms, ranked, partial, suggestion }: Ranking,
  popular: ReadonlyArray<string>,
  page: number
): ExploreResults => {
  const pageCount = Math.max(1, Math.ceil(ranked.length / PAGE_SIZE));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pageCount);
  return {
    query,
    page: current,
    pageCount,
    total: ranked.length,
    people: ranked
      .slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
      .map((e) => matchedFirst(e, terms)),
    popularSkills: [...popular],
    ...(partial && ranked.length > 0 ? { partial: true } : {}),
    ...(suggestion ? { suggestion } : {}),
  };
};
