import type { Entry } from './listing';

/** Each word people's resumes use, with how many resumes use it. */
export interface Vocabulary {
  counts: ReadonlyMap<string, number>;
  /** The words common enough to suggest, with their counts. */
  common: ReadonlyArray<readonly [string, number]>;
}

/** How many resumes a word needs to be suggested: a word, not a name. */
const COMMON = 10;

/**
 * How many times more common the suggestion must be than a word some
 * resumes do have: "pyhton" is in 2, "python" in 1,684, but a name in
 * one resume isn't "admin".
 */
const MORE_COMMON = 50;

/**
 * How likely a suggestion must be (resumes using it, divided by ten for
 * each edit): "enginwwe" is "engineer" (3 edits, 1,600 resumes), but
 * "colocation" isn't "corporation" (3 edits, 101).
 */
const LIKELY = 1;

/** Words, not numbers or links: what a misspelling could have meant. */
const WORD = /^[a-z][a-z0-9+#.-]{2,30}$/;

/** Words every summary has, never what someone searched for. */
const FILLER = new Set(
  'and are but for from has have into its not our that the this was were will with you your'.split(
    ' '
  )
);

/** The words of every resume, for suggesting a spelling. */
export const vocabularyOf = (all: ReadonlyArray<Entry>): Vocabulary => {
  const counts = new Map<string, number>();
  for (const entry of all)
    for (const word of entry.words)
      if (WORD.test(word)) counts.set(word, (counts.get(word) ?? 0) + 1);
  const common = [...counts].filter(
    ([word, n]) => n >= COMMON && !FILLER.has(word)
  );
  return { counts, common };
};

/**
 * Edits between two words (a letter added, dropped, changed, or two
 * swapped), or `limit + 1` once it is sure to be more than `limit`.
 */
export const distance = (a: string, b: string, limit: number) => {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let before: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let least = i;
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(
        (previous[j] ?? 0) + 1,
        (row[j - 1] ?? 0) + 1,
        (previous[j - 1] ?? 0) + same
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d = Math.min(d, (before[j - 2] ?? 0) + 1);
      row.push(d);
      least = Math.min(least, d);
    }
    if (least > limit) return limit + 1;
    before = previous;
    previous = row;
  }
  return previous[b.length] ?? limit + 1;
};

/** How many edits a word of this length may be from what was meant. */
const allowance = (word: string) =>
  word.length >= 8 ? 3 : word.length >= 6 ? 2 : word.length >= 4 ? 1 : 0;

/**
 * The common word closest to `word`, fewer edits counting far more than
 * how common it is: "embeeded" is "embedded", "enginwwe" "engineer" (in
 * 2,000 resumes) rather than "engine" (in 64). Undefined when nothing
 * common is close, or `word` is common itself.
 */
export const closest = (vocabulary: Vocabulary, word: string) => {
  const limit = allowance(word);
  const own = vocabulary.counts.get(word) ?? 0;
  if (limit === 0 || own >= COMMON) return undefined;
  const least = own === 0 ? COMMON : own * MORE_COMMON;
  let best: { word: string; score: number } | undefined;
  for (const [candidate, n] of vocabulary.common) {
    if (n < least) continue;
    const d = distance(word, candidate, limit);
    if (d > limit || d === 0) continue;
    const score = n / 10 ** d;
    if (score < LIKELY) continue;
    if (!best || score > best.score) best = { word: candidate, score };
  }
  return best?.word;
};

/**
 * The query with each rare word replaced by the common one it most likely
 * meant ("embeeded" → "embedded"), or undefined when there is nothing to
 * fix. `known` words (a skill's other names) are kept as typed.
 */
export const suggestionFor = (
  vocabulary: Vocabulary,
  words: ReadonlyArray<string>,
  known: (word: string) => boolean
) => {
  let changed = false;
  const fixed = words.map((word) => {
    if (known(word)) return word;
    const near = closest(vocabulary, word);
    if (!near) return word;
    changed = true;
    return near;
  });
  return changed ? fixed.join(' ') : undefined;
};
