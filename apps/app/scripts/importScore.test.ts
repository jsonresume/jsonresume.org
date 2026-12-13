import { describe, expect, it } from 'vitest';
import { scoreImport } from './importScore';

const example = {
  basics: {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    location: { city: 'London' },
  },
  work: [
    {
      name: 'Engines Ltd',
      position: 'Programmer',
      startDate: '2021-03',
      highlights: ['a', 'b'],
    },
  ],
  education: [{ institution: 'Somerville', area: 'Mathematics' }],
  skills: [{ name: 'Analysis' }, { name: 'C++' }],
};

describe('scoreImport', () => {
  it('counts every field of the example once, read loosely', () => {
    const got = {
      basics: {
        name: 'ada lovelace',
        email: 'ADA@example.com',
        location: { city: 'London' },
      },
      work: [
        {
          name: 'Engines Ltd.',
          position: 'Programmer',
          startDate: '2021-03-01',
          highlights: ['a'],
        },
      ],
      education: [{ institution: 'Somerville', area: 'Maths' }],
      skills: [{ name: 'C++' }],
    };
    const score = scoreImport(example, got);
    // name, email, city; company, position, start; school, area; 2 skills; 2 highlights
    expect(score.expected).toBe(12);
    expect(score.misses).toEqual([
      'education Somerville area',
      'skill Analysis',
    ]);
    expect(score.matched).toBe(9);
  });

  it('scores an empty import as nothing right', () => {
    expect(scoreImport(example, {}).matched).toBe(0);
  });
});
