import type { ExploreResults } from '@repo/api';
import { wordsOf, type Entry } from './listing';
import { termOf, type Term } from './spellings';
import { skillKey } from '@repo/jobs/skills';

export const PAGE_SIZE = 24;

/** The words of a query: "React, Berlin" is react and berlin. */
export const termsOf = (query: string) =>
  query
    .toLowerCase()
    .split(/[\s,]+/)
    .map((t) => t.replace(/^@/, ''))
    .filter((t) => t.length > 0)
    .slice(0, 8);

/** What may follow a term in another spelling of it: reactjs, react.js, python3. */
const VARIANT = /^(?:\.?js|lang|\d[\w.]*|[-_.].*)$/;

/**
 * How a word matches a term: the same word, or another spelling of it
 * ("react" finds "reactjs", "python" finds "python3"), but never a
 * different word that happens to start the same ("java" isn't "javascript").
 */
const fit = (word: string, term: string) =>
  word === term
    ? 1
    : word.startsWith(term) && VARIANT.test(word.slice(term.length))
    ? 0.5
    : 0;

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

const newest = (a: Entry, b: Entry) =>
  (b.listing.updatedAt ?? '').localeCompare(a.listing.updatedAt ?? '');

/**
 * The skills most resumes list, as they're most often written ("Python",
 * not "python"). Compounds such as "JavaScript / TypeScript" are left out:
 * as a search they'd only find that exact pairing.
 */
export const popularSkills = (all: ReadonlyArray<Entry>, count = 16) => {
  const tally = new Map<
    string,
    { n: number; spellings: Map<string, number> }
  >();
  for (const entry of all)
    for (const skill of entry.listing.skills) {
      if (/[/,&|]/.test(skill)) continue;
      const key = skill.toLowerCase();
      const seen = tally.get(key) ?? { n: 0, spellings: new Map() };
      seen.n += 1;
      seen.spellings.set(skill, (seen.spellings.get(skill) ?? 0) + 1);
      tally.set(key, seen);
    }
  const commonest = (spellings: Map<string, number>) =>
    [...spellings].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
  return [...tally.values()]
    .sort((a, b) => b.n - a.n)
    .slice(0, count)
    .map((s) => commonest(s.spellings));
};

/**
 * One page of people matching every word of the query, best matches first
 * (skills, then name and headline, then anywhere), fuller and newer
 * resumes breaking ties. With no query, the fullest resumes first. When
 * nobody matches every word of a longer query, the people matching most
 * of them, marked `partial` (2 in 10 two-word searches found nobody).
 */
export const search = (
  all: ReadonlyArray<Entry>,
  popular: ReadonlyArray<string>,
  query: string,
  page: number
): ExploreResults => {
  const terms = termsOf(query).map(termOf);
  const every =
    terms.length === 0
      ? [...all].sort(
          (a, b) =>
            Math.round(b.fullness) - Math.round(a.fullness) || newest(a, b)
        )
      : rank(all, terms, false);
  const partial = every.length === 0 && terms.length > 1;
  const ranked = partial ? rank(all, terms, true) : every;
  const pageCount = Math.max(1, Math.ceil(ranked.length / PAGE_SIZE));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pageCount);
  return {
    query: query.trim(),
    page: current,
    pageCount,
    total: ranked.length,
    people: ranked
      .slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
      .map((e) => matchedFirst(e, terms)),
    popularSkills: [...popular],
    ...(partial && ranked.length > 0 ? { partial: true } : {}),
  };
};
