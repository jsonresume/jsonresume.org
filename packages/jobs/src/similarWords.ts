import type { JobSummary } from '@repo/api';
import { skillKey } from './skillNames';

/** A post's skills, names and keywords alike, as comparable keys. */
export const skillWords = (
  skills: ReadonlyArray<{ name: string; keywords: ReadonlyArray<string> }>
): ReadonlySet<string> =>
  new Set(
    skills
      .flatMap((s) => [s.name, ...s.keywords])
      .map(skillKey)
      .filter((k) => k !== '')
  );

/** Words that say what a title is about, not its level or form. */
const FILLER = new Set(
  'senior sr junior jr staff principal lead the and of a for at engineer engineers i ii iii remote full time'.split(
    ' '
  )
);

export const titleWords = (title: string): ReadonlySet<string> =>
  new Set(
    (title.toLowerCase().match(/[a-z0-9+#.]+/g) ?? []).filter(
      (w) => !FILLER.has(w)
    )
  );

const jaccard = (a: ReadonlySet<string>, b: ReadonlySet<string>) => {
  let shared = 0;
  for (const x of a) if (b.has(x)) shared++;
  const union = a.size + b.size - shared;
  return { shared, score: union === 0 ? 0 : shared / union };
};

/**
 * Below this many shared skills two posts are rarely alike. Calibrated on
 * the 431 open jobs with vectors (2026-12-15): of the five picks with at
 * least 3 shared skills, ranked by skill overlap plus 0.6 x title overlap,
 * 77% were also similar by vector (cosine >= 0.55), against 16% of random
 * pairs; about half of pages get none, as niche roles do with vectors.
 */
export const MIN_SHARED = 3;
const TITLE_WEIGHT = 0.6;

export interface WordCandidate {
  summary: JobSummary;
  skills: ReadonlySet<string>;
  title: ReadonlySet<string>;
}

/**
 * Candidates ranked by the skills and title words they share with a post,
 * best first: for a post without a vector (posted while the model account
 * refuses work), so its page still lists similar jobs. The caller filters
 * out the post itself, its company and places nobody could take both from.
 */
export const rankByWords = (
  target: { skills: ReadonlySet<string>; title: ReadonlySet<string> },
  candidates: ReadonlyArray<WordCandidate>
): JobSummary[] =>
  candidates
    .flatMap((c) => {
      const skills = jaccard(target.skills, c.skills);
      if (skills.shared < MIN_SHARED) return [];
      const title = jaccard(target.title, c.title).score;
      return [
        { summary: c.summary, score: skills.score + TITLE_WEIGHT * title },
      ];
    })
    .sort((a, b) => b.score - a.score)
    .map((c) => c.summary);
