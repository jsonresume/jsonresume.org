import { describe, expect, it } from 'vitest';
import { noFacts } from './facts';
import type { Posting } from './posting';
import { retrieve, type OpenJob } from './ranking';
import { posting } from './test/fixtures';
import {
  retrieveByWords,
  STAND_IN_MAX,
  wordCosine,
  wordStandIn,
} from './wordsRank';

const job = (
  id: number,
  skills: ReadonlyArray<string>,
  x: number | null,
  p: Partial<Posting> = {}
): OpenJob => ({
  row: {
    id,
    posting: posting({
      remote: 'remote_global',
      skills: skills.map((name) => ({ name, keywords: [] })),
      ...p,
    }),
    postedAt: new Date('2026-12-14T00:00:00Z'),
    months: 1,
  },
  vector: x === null ? null : new Float32Array([x, Math.sqrt(1 - x * x)]),
  text: '',
  facts: noFacts,
});

const resume = {
  skills: [{ name: 'TypeScript', keywords: ['React', 'Postgres'] }],
};

describe('skills shared, on the cosine scale', () => {
  it('runs from 0.35 with none to 0.65 with all', () => {
    const score = wordCosine(new Set(['typescript', 'react']));
    expect(score(job(1, ['Go'], null))).toBeCloseTo(0.35);
    expect(score(job(2, ['TypeScript', 'React'], null))).toBeCloseTo(0.65);
    expect(score(job(3, ['TypeScript', 'Go'], null))).toBeCloseTo(0.5);
  });

  it('ranks every job by words when the resume has no vector', () => {
    const ranked = retrieveByWords(
      [job(1, ['Go'], 0.6), job(2, ['React'], null)],
      resume,
      'AU'
    );
    expect(ranked.map((r) => r.job.row.id)).toEqual([2, 1]);
  });
});

describe('jobs not yet embedded, among embedded ones', () => {
  const base = new Float32Array([1, 0]);

  it('are kept, scored by the skills they share, never above STAND_IN_MAX', () => {
    const ranked = retrieve(
      [
        job(1, ['Go'], 0.58),
        job(2, ['TypeScript', 'React', 'Postgres'], null),
        job(3, ['Go'], null),
        job(4, ['Go'], 0.62),
      ],
      base,
      base,
      'AU',
      null,
      wordStandIn(resume)
    );
    expect(ranked.map((r) => r.job.row.id)).toEqual([4, 2, 1, 3]);
    const unembedded = ranked.find((r) => r.job.row.id === 2);
    expect(unembedded?.cosine).toBe(STAND_IN_MAX);
    expect(unembedded?.order).toBe(STAND_IN_MAX);
    expect(unembedded?.toward).toBeNull();
  });

  it('still leave out what the candidate can’t take', () => {
    const usOnly = job(5, ['React'], null, {
      remote: 'remote_region',
      remoteRegions: ['US'],
    });
    expect(
      retrieve([usOnly], base, base, 'AU', null, wordStandIn(resume))
    ).toEqual([]);
  });

  it('sit at the floor without a stand-in', () => {
    const [only] = retrieve([job(6, ['React'], null)], base, base, 'AU');
    expect(only?.cosine).toBe(0.35);
  });
});
