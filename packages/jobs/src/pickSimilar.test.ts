import { describe, expect, it } from 'vitest';
import type { Posting } from './posting';
import { openAt, pickSimilar, SIMILAR_LIMIT, type Candidate } from './similar';
import { skillWords, titleWords, type WordCandidate } from './similarWords';
import { toSummary } from './summary';
import { posting } from './test/fixtures';
import { normalize } from './vectors';

const STACK = ['TypeScript', 'React', 'Postgres'];

/** An open job: a vector at `angle` (radians), or none (not yet embedded). */
const candidate = (
  id: number,
  angle: number | null,
  skills: ReadonlyArray<string> = [],
  p: Partial<Posting> = {}
): Candidate & WordCandidate => {
  const post = posting({
    company: `Company ${id}`,
    title: 'Frontend Engineer',
    remote: 'remote_global',
    skills: skills.map((name) => ({ name, keywords: [] })),
    ...p,
  });
  return {
    summary: toSummary({
      id,
      posting: post,
      postedAt: new Date('2026-12-14T00:00:00Z'),
      months: 1,
    }),
    vector:
      angle === null ? null : normalize([Math.cos(angle), Math.sin(angle)]),
    skills: skillWords(post.skills),
    title: titleWords(post.title),
  };
};

const job = {
  id: 1,
  company: 'Acme',
  companySlug: 'acme',
  title: 'Senior Frontend Engineer',
  remote: 'remote_global' as const,
  remoteRegions: [],
  skillDetails: STACK.map((name) => ({ name, keywords: [] })),
};
const embedded = normalize([1, 0]);
const ids = (found: ReadonlyArray<{ id: number }>) => found.map((j) => j.id);

describe('similar jobs with posts not yet embedded', () => {
  it('lists close posts by vector first, then new posts sharing enough skills', () => {
    const found = pickSimilar(job, embedded, [
      candidate(2, 0.1),
      candidate(3, null, STACK),
      candidate(4, null, ['Go', 'Rust']),
      candidate(5, 1.4),
    ]);
    expect(ids(found)).toEqual([2, 3]);
  });

  it('keeps the closest by vector when they fill the list', () => {
    const close = Array.from({ length: SIMILAR_LIMIT }, (_, i) =>
      candidate(10 + i, 0.05 * i)
    );
    const found = pickSimilar(job, embedded, [
      candidate(3, null, STACK),
      ...close,
    ]);
    expect(ids(found)).toEqual(ids(close.map((c) => c.summary)));
  });

  it('matches a post without a vector by words, among every open post', () => {
    const found = pickSimilar(job, null, [
      candidate(2, 0.1, STACK),
      candidate(3, null, STACK),
      candidate(4, null, ['Go']),
    ]);
    expect(ids(found).sort()).toEqual([2, 3]);
  });

  it('never lists the post itself, its company, or one out of its reach', () => {
    const found = pickSimilar(job, embedded, [
      candidate(1, null, STACK),
      candidate(6, null, STACK, { company: 'Acme' }),
      candidate(7, null, STACK, {
        remote: 'onsite',
        countryCode: 'US',
        city: 'Austin',
      }),
    ]);
    expect(ids(found)).toEqual([7]);
    const usOnly = {
      ...job,
      remote: 'remote_region' as const,
      remoteRegions: ['US'],
    };
    expect(
      ids(
        pickSimilar(usOnly, embedded, [
          candidate(8, null, STACK, {
            remote: 'remote_region',
            remoteRegions: ['EU'],
          }),
        ])
      )
    ).toEqual([]);
  });
});

describe('open jobs at a company', () => {
  it('counts them as its company page matches them', () => {
    const all = [
      candidate(2, 0, [], { company: 'Acme, Inc.' }),
      candidate(3, 0, [], { company: 'ACME' }),
      candidate(4, 0, [], { company: 'Acme Labs' }),
    ];
    expect(openAt('acme', all)).toBe(2);
    expect(openAt('acme-inc', all)).toBe(2);
    expect(openAt('nobody', all)).toBe(0);
    expect(openAt('', all)).toBe(0);
  });
});
