import { describe, expect, it } from 'vitest';
import { skillParts } from './skillParts';

const keys = (name: string) => skillParts(name).map((p) => p.key);

describe('skillParts', () => {
  it('splits pairs of known skills, keeping each spelling', () => {
    expect(skillParts('JavaScript/TypeScript')).toEqual([
      { key: 'javascript', name: 'JavaScript' },
      { key: 'typescript', name: 'TypeScript' },
    ]);
    expect(keys('React / Next.js')).toEqual(['react', 'nextjs']);
    expect(keys('C/C++')).toEqual(['c', 'cpp']);
  });

  it('keeps known compounds and unknown parts whole', () => {
    expect(keys('CI/CD')).toEqual(['ci-cd']);
    expect(keys('TCP/IP')).toHaveLength(1);
    expect(keys('Rust')).toEqual(['rust']);
    expect(keys('')).toEqual([]);
  });
});
