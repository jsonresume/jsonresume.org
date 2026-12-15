import type { JobSummary } from '@repo/api';
import { describe, expect, it } from 'vitest';
import { rankByWords, skillWords, titleWords } from './similarWords';

const summary = (id: number): JobSummary =>
  ({ id, title: `Job ${id}`, company: `Co ${id}` } as JobSummary);

const candidate = (
  id: number,
  skills: ReadonlyArray<string>,
  title = 'Engineer'
) => ({
  summary: summary(id),
  skills: skillWords(skills.map((name) => ({ name, keywords: [] }))),
  title: titleWords(title),
});

const target = {
  skills: skillWords([
    { name: 'TypeScript', keywords: ['React', 'Node.js'] },
    { name: 'PostgreSQL', keywords: ['AWS'] },
  ]),
  title: titleWords('Senior Full-Stack Engineer'),
};

describe('skillWords', () => {
  it('reads names and keywords as skill keys', () => {
    const words = skillWords([{ name: 'NodeJS', keywords: ['Postgres'] }]);
    expect(words.size).toBe(2);
    expect(skillWords([{ name: 'Node.js', keywords: [] }])).toEqual(
      skillWords([{ name: 'node js', keywords: [] }])
    );
  });
});

describe('titleWords', () => {
  it('drops level and filler words', () => {
    expect([...titleWords('Senior Backend Engineer (Remote)')]).toEqual([
      'backend',
    ]);
  });
});

describe('rankByWords', () => {
  it('lists posts sharing at least three skills, most shared first', () => {
    const found = rankByWords(target, [
      candidate(1, ['TypeScript', 'React', 'AWS', 'Go']),
      candidate(2, ['TypeScript', 'React', 'Node.js', 'PostgreSQL']),
      candidate(3, ['TypeScript', 'Rust']),
    ]);
    expect(found.map((j) => j.id)).toEqual([2, 1]);
  });

  it('breaks ties on title words', () => {
    const skills = ['TypeScript', 'React', 'AWS'];
    const found = rankByWords(target, [
      candidate(4, skills, 'Data Engineer'),
      candidate(5, skills, 'Full-Stack Developer'),
    ]);
    expect(found.map((j) => j.id)).toEqual([5, 4]);
  });

  it('lists nothing for a post without skills', () => {
    const bare = { skills: new Set<string>(), title: titleWords('Designer') };
    expect(rankByWords(bare, [candidate(6, ['TypeScript'])])).toEqual([]);
  });
});
