import { Predicate } from 'effect';
import { eligibility } from './eligibility';
import type { OpenJob, retrieve } from './ranking';
import { skillKey } from './skillNames';

/** Overlap enough to count as a full match: a post names a handful of skills. */
const ENOUGH = 6;

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter(Predicate.isString) : [];
const objects = (v: unknown): Array<Record<string, unknown>> =>
  Array.isArray(v) ? v.filter(Predicate.isObject) : [];

/** The skills a resume names: skills and their keywords, projects' keywords. */
export const resumeSkillKeys = (resume: unknown): ReadonlySet<string> => {
  const r = Predicate.isObject(resume)
    ? (resume as Record<string, unknown>)
    : {};
  const names = [
    ...objects(r.skills).flatMap((s) => [
      ...(Predicate.isString(s.name) ? [s.name] : []),
      ...strings(s.keywords),
    ]),
    ...objects(r.projects).flatMap((p) => strings(p.keywords)),
  ];
  return new Set(names.map(skillKey).filter((k) => k !== ''));
};

/** Skills a job shares with a resume, on the cosine's scale: 0.35 none to 0.65 all. */
export const wordCosine =
  (mine: ReadonlySet<string>) =>
  (job: OpenJob): number => {
    const theirs = new Set(
      job.row.posting.skills
        .flatMap((s) => [s.name, ...s.keywords])
        .map(skillKey)
        .filter((k) => k !== '')
    );
    const shared = [...theirs].filter((k) => mine.has(k)).length;
    return (
      0.35 +
      0.3 * Math.min(1, shared / Math.max(1, Math.min(theirs.size, ENOUGH)))
    );
  };

/**
 * A resume's best embedded jobs sit near 0.6 (ranking.ts): a job not yet
 * embedded, scored by its words among them, goes no higher, so a post that
 * lists common skills doesn't jump every closer match.
 */
export const STAND_IN_MAX = 0.6;

/** For `retrieve`: a job not yet embedded, scored by the skills it shares. */
export const wordStandIn = (resume: unknown) => {
  const score = wordCosine(resumeSkillKeys(resume));
  return (job: OpenJob) => Math.min(STAND_IN_MAX, score(job));
};

/**
 * Open jobs ranked by the skills they share with the resume, for when the
 * resume can't be embedded (the model account out of credit, 2026-12-13):
 * the same shape as `retrieve`, its cosine standing in at the same scale,
 * so pay, level and place still cap the score.
 */
export const retrieveByWords = (
  open: ReadonlyArray<OpenJob>,
  resume: unknown,
  country: string | undefined
): ReturnType<typeof retrieve> => {
  const score = wordCosine(resumeSkillKeys(resume));
  return open
    .map((job) => {
      const cosine = score(job);
      return {
        job,
        toward: null,
        cosine,
        order: cosine,
        eligible: eligibility(job.row.posting, country),
        placed: country !== undefined,
      };
    })
    .filter((r) => r.eligible !== 'no')
    .sort((a, b) => b.order - a.order);
};
