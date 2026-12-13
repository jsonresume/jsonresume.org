import { describe, expect, it } from 'vitest';
import { mostSimilar, SIMILAR_LIMIT, type Candidate } from './similar';
import { toSummary } from './summary';
import { posting } from './test/fixtures';
import { normalize } from './vectors';

/** A job whose vector points at `angle` (radians) in two dimensions. */
const job = (id: number, company: string, angle: number): Candidate => ({
  summary: toSummary({
    id,
    posting: posting({ company }),
    postedAt: new Date('2026-12-01T00:00:00Z'),
    months: 1,
  }),
  vector: normalize([Math.cos(angle), Math.sin(angle)]),
});

const target = { id: 1, company: 'Acme', vector: normalize([1, 0]) };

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
});
