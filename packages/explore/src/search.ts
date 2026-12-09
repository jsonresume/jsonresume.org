import type { ExploreResults } from '@repo/api';
import { wordsOf, type Entry } from './listing';
import { pageOf, type Ranking } from './page';
import { fit, termOf, type Term } from './spellings';
import { suggestionFor, type Vocabulary } from './suggest';
import { skillKey } from '@repo/jobs/skills';

export { PAGE_SIZE } from './page';

/** The words of a query: "React, Berlin" is react and berlin. */
export const termsOf = (query: string) =>
  query
    .toLowerCase()
    .split(/[\s,]+/)
    .map((t) => t.replace(/^@/, ''))
    .filter((t) => t.length > 0)
    .slice(0, 8);

const best = (words: Iterable<string>, term: string) => {
  let top = 0;
  for (const word of words) {
    top = Math.max(top, fit(word, term));
    if (top === 1) break;
  }
  return top;
};

/** The best fit of any of a term's spellings, or 1 for a skill it names. */
const bestOf = (words: ReadonlySet<string>, term: Term) => {
  let top = 0;
  for (const spelling of term.spellings) {
    if (words.has(spelling)) return 1;
    top = Math.max(top, best(words, spelling));
  }
  return top;
};

/** How many skills count as someone's main ones: people list those first. */
const LEAD_SKILLS = 3;

/**
 * How well an entry matches every term, or 0 when one is missing (with
 * `some`, how many terms it matches comes first instead). A skill
 * counts 3, one of the first listed 1 more, and the name or headline 2 on
 * top: with "python", a Python Developer comes before a wireless engineer
 * who lists it eighth (1,684 people list Python, and each used to tie).
 */
const relevance = (entry: Entry, terms: ReadonlyArray<Term>, some = false) => {
  let score = 0;
  let found = 0;
  for (const term of terms) {
    const named = entry.skillKeys.has(term.key);
    const match = named ? 1 : bestOf(entry.words, term);
    if (match === 0) {
      if (some) continue;
      return 0;
    }
    found += 1;
    const { name, label, username } = entry.listing;
    const skill = named ? 3 : 0;
    const lead = entry.skills
      .slice(0, LEAD_SKILLS)
      .some((s) => skillKey(s) === term.key)
      ? 1
      : 0;
    const heading = new Set(wordsOf(`${name} ${label ?? ''} ${username}`));
    const headline = bestOf(heading, term) > 0 ? 2 : 0;
    score += match * (skill + lead + headline || 1);
  }
  // "data engineer" as written, in the headline: worth more than both words
  // found apart (a "Data" skill and an "Engineer" one).
  if (terms.length > 1) {
    const said = ` ${wordsOf(entry.listing.label ?? '').join(' ')} `;
    const words = terms.map((t) => t.word).join(' ');
    if (said.includes(` ${words} `)) score += 4 * terms.length;
  }
  return some && found > 0 ? found * 1000 + score : score;
};

/** Entries with a score above 0, best first. */
const rank = (
  all: ReadonlyArray<Entry>,
  terms: ReadonlyArray<Term>,
  some: boolean
) =>
  all
    .map((entry) => ({ entry, score: relevance(entry, terms, some) }))
    .filter((r) => r.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.entry.fullness - a.entry.fullness ||
        newest(a.entry, b.entry)
    )
    .map((r) => r.entry);

const newest = (a: Entry, b: Entry) =>
  (b.listing.updatedAt ?? '').localeCompare(a.listing.updatedAt ?? '', 'en');

/**
 * One page of people matching every word of the query, best matches first
 * (skills, then name and headline, then anywhere), fuller and newer
 * resumes breaking ties. With no query, the fullest resumes first. When
 * nobody matches every word of a longer query, the people matching most
 * of them, marked `partial` (2 in 10 two-word searches found nobody).
 * When a word is rare and a common one is close, a `suggestion`: the query
 * spelt as people write it ("Embeeded" found nobody, twice, on 2026-11-28).
 */
export const search = (
  all: ReadonlyArray<Entry>,
  popular: ReadonlyArray<string>,
  query: string,
  page: number,
  vocabulary?: Vocabulary
): ExploreResults => pageOf(rankingOf(all, query, vocabulary), popular, page);

export const rankingOf = (
  all: ReadonlyArray<Entry>,
  query: string,
  vocabulary?: Vocabulary
): Ranking => {
  const terms = termsOf(query).map(termOf);
  const every =
    terms.length === 0
      ? [...all].sort(
          (a, b) =>
            Math.round(b.fullness) - Math.round(a.fullness) || newest(a, b)
        )
      : rank(all, terms, false);
  const partial = every.length === 0 && terms.length > 1;
  // A word few resumes have, and one many have is close: maybe misspelt.
  const common = (t: Term) =>
    t.spellings.some((w) => (vocabulary?.counts.get(w) ?? 0) >= 10);
  return {
    query: query.trim(),
    terms,
    ranked: partial ? rank(all, terms, true) : every,
    partial,
    suggestion: vocabulary
      ? suggestionFor(
          vocabulary,
          terms.map((t) => t.word),
          (word) => terms.some((t) => t.word === word && common(t))
        )
      : undefined,
  };
};
