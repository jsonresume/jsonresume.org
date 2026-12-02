import { describe, expect, it } from 'vitest';
import { toEntry } from './listing';
import { search } from './search';
import { closest, distance, vocabularyOf } from './suggest';

const person = (username: string, keywords: string[]) =>
  toEntry({
    username,
    resume: { basics: { name: username }, skills: [{ name: 'All', keywords }] },
    updatedAt: null,
  });

const many = (n: number, keywords: string[]) =>
  Array.from({ length: n }, (_, i) => person(`p${keywords[0]}${i}`, keywords));
const all = [
  ...many(12, ['Embedded', 'IoT', 'Systems']),
  ...many(60, ['Python', 'Rust']),
  ...many(15, ['Admin']),
  person('typo', ['Pyhton']),
  person('ed', ['Python', 'Embedder']),
  person('fay', ['Admir']),
].flatMap((e) => e ?? []);
const vocabulary = vocabularyOf(all);

describe('distance', () => {
  it('counts a letter changed, dropped, added or two swapped as one', () => {
    expect(distance('embeeded', 'embedded', 2)).toBe(1);
    expect(distance('pyhton', 'python', 2)).toBe(1);
    expect(distance('rus', 'rust', 2)).toBe(1);
    expect(distance('kubernetes', 'k8s', 2)).toBe(3);
  });
});

describe('vocabularyOf', () => {
  it('counts each word once per resume, offering only common ones', () => {
    expect(vocabulary.counts.get('embedded')).toBe(12);
    expect(vocabulary.counts.get('embedder')).toBe(1);
    expect(vocabulary.common.map(([w]) => w)).not.toContain('embedder');
  });
});

describe('closest', () => {
  it('finds the word meant, and nothing for short or far words', () => {
    expect(closest(vocabulary, 'embeeded')).toBe('embedded');
    expect(closest(vocabulary, 'sytems')).toBe('systems');
    expect(closest(vocabulary, 'pyhton')).toBe('python'); // in 1, python in 61
    expect(closest(vocabulary, 'embeded')).toBe('embedded');
    expect(closest(vocabulary, 'iot')).toBeUndefined();
    expect(closest(vocabulary, 'cobol')).toBeUndefined();
    expect(closest(vocabulary, 'rest')).toBe('rust');
    expect(closest(vocabulary, 'pythonista')).toBeUndefined(); // 4 edits
    expect(closest(vocabulary, 'emxexdded')).toBeUndefined(); // 12 resumes, 3 edits
  });
});

describe('search suggestions', () => {
  const run = (q: string) => search(all, [], q, 1, vocabulary);

  it('offers the spelling people use when a word finds nobody', () => {
    const one = run('Embeeded');
    expect(one.total).toBe(0);
    expect(one.suggestion).toBe('embedded');
    expect(run(one.suggestion ?? '').total).toBe(12);
  });

  it('fixes only the misspelt words of a longer query', () => {
    const results = run('embedded sytems iot');
    expect(results.partial).toBe(true);
    expect(results.suggestion).toBe('embedded systems iot');
  });

  it('offers the common spelling even when someone wrote the typo', () => {
    const results = run('pyhton');
    expect(results.total).toBe(1);
    expect(results.suggestion).toBe('python');
  });

  it('suggests nothing for common words, or a name only a little like one', () => {
    expect(run('embedded').suggestion).toBeUndefined();
    expect(run('python embedded').suggestion).toBeUndefined();
    expect(run('cobol').suggestion).toBeUndefined();
    expect(run('admir').suggestion).toBeUndefined(); // not "admin"
  });
});
