import { describe, expect, it } from 'vitest';
import type { Posting } from './posting';
import { mostSimilar, reachOf, SIMILAR_LIMIT, type Candidate } from './similar';
import { toSummary } from './summary';
import { posting } from './test/fixtures';
import { normalize } from './vectors';

/** A job whose vector points at `angle` (radians) in two dimensions. */
const job = (
  id: number,
  company: string,
  angle: number,
  where: Partial<Posting> = {}
): Candidate => ({
  summary: toSummary({
    id,
    posting: posting({ company, ...where }),
    postedAt: new Date('2026-12-01T00:00:00Z'),
    months: 1,
  }),
  vector: normalize([Math.cos(angle), Math.sin(angle)]),
});

const target = {
  id: 1,
  company: 'Acme',
  vector: normalize([1, 0]),
  remote: 'remote_global' as const,
  remoteRegions: [],
};
const usOnly = {
  ...target,
  remote: 'remote_region' as const,
  remoteRegions: ['US'],
};

describe('similar jobs', () => {
  it('lists the closest posts first', () => {
    const found = mostSimilar(target, [
      job(2, 'Far', 0.9),
      job(3, 'Near', 0.1),
      job(4, 'Middle', 0.5),
    ]);
    expect(found.map((j) => j.id)).toEqual([3, 4, 2]);
  });

  it('never lists the job itself or another post from its company', () => {
    const found = mostSimilar(target, [
      job(1, 'Acme', 0),
      job(5, ' acme ', 0),
      // As its company page matches it.
      job(9, 'Acme, Inc.', 0),
      job(6, 'Other', 0.2),
    ]);
    expect(found.map((j) => j.id)).toEqual([6]);
  });

  it('leaves out posts that only share being jobs (cosine under 0.55)', () => {
    // cos(1.0) is 0.54.
    expect(mostSimilar(target, [job(7, 'Unrelated', 1.0)])).toEqual([]);
  });

  it('keeps posts without a company when the job names none', () => {
    const found = mostSimilar({ ...target, company: '' }, [job(8, '', 0.1)]);
    expect(found.map((j) => j.id)).toEqual([8]);
  });

  it(`lists at most ${SIMILAR_LIMIT}`, () => {
    const many = Array.from({ length: 9 }, (_, i) => job(10 + i, `C${i}`, 0));
    expect(mostSimilar(target, many)).toHaveLength(SIMILAR_LIMIT);
  });

  it('leaves out posts no one who can take this one could take', () => {
    const found = mostSimilar(usOnly, [
      job(20, 'Europe only', 0.1, {
        remote: 'remote_region',
        remoteRegions: ['Europe'],
      }),
      job(21, 'Anywhere', 0.2, { remote: 'remote_global', remoteRegions: [] }),
      job(22, 'US remote', 0.3, {
        remote: 'remote_region',
        remoteRegions: ['North America'],
      }),
      job(23, 'Berlin office', 0.15, {
        remote: 'onsite',
        countryCode: 'DE',
        remoteRegions: [],
      }),
      job(24, 'NYC office', 0.4, {
        remote: 'onsite',
        countryCode: 'US',
        remoteRegions: [],
      }),
    ]);
    expect(found.map((j) => j.id)).toEqual([21, 22, 24]);
  });

  it('reads where a job is open, and keeps posts whose reach is unclear', () => {
    expect(reachOf({ remote: 'remote_global', remoteRegions: [] })).toBe(
      'anywhere'
    );
    expect(
      reachOf({ remote: 'remote_region', remoteRegions: ['somewhere odd'] })
    ).toBe('anywhere');
    const iceland = reachOf({
      remote: 'onsite',
      remoteRegions: [],
      countryCode: 'is',
    });
    expect(iceland === 'anywhere' ? [] : [...iceland]).toEqual(['IS']);
    const fuzzy = job(30, 'Fuzzy', 0.1, {
      remote: 'remote_region',
      remoteRegions: ['somewhere odd'],
    });
    expect(mostSimilar(usOnly, [fuzzy]).map((j) => j.id)).toEqual([30]);
  });
});
