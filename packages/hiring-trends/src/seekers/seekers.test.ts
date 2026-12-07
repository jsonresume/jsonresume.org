import { describe, expect, it } from 'vitest';
import type { TrendPost } from '../post';
import { skillSupply, type SeekerPost } from '../supply';
import { countryOf } from './countries';
import { seekerFacts, skillsOf } from './parse';

describe('seekerFacts', () => {
  it('reads the template lines, and nothing personal', () => {
    const html =
      'Location: Minneapolis, MN, USA<p>Remote: Yes<p>Willing to relocate: No<p>Technologies: TypeScript, React, Node, PostgreSQL (5 years), CI&#x2F;CD<p>Résumé: https://example.com/cv.pdf<p>Email: ada@example.com';
    const facts = seekerFacts(html);
    expect(facts).toEqual({
      country: 'US',
      remote: 'yes',
      relocate: 'no',
      skills: ['typescript', 'react', 'node.js', 'postgresql', 'ci-cd'],
    });
    expect(JSON.stringify(facts)).not.toMatch(/example|ada/);
  });

  it('reads fields run together on one line', () => {
    expect(
      seekerFacts(
        'Location: Indore, India Remote: Yes, remote only Willing to relocate: Yes Technologies: Python, Django'
      )
    ).toEqual({
      country: 'IN',
      remote: 'yes',
      relocate: 'yes',
      skills: ['python', 'django'],
    });
  });

  it('skips a post without the template', () => {
    expect(
      seekerFacts('Hi! I build things. Reach me on twitter.')
    ).toBeUndefined();
  });

  it('keeps short names and drops sentences from the skills', () => {
    expect(
      skillsOf('Go, Rust; Kubernetes | worked on payments at a large fintech')
    ).toEqual(['go', 'rust', 'kubernetes']);
  });

  it('splits known skills named together, and drops a closing "etc."', () => {
    expect(
      skillsOf('HTML/CSS, C/C++, CI/CD, TCP/IP, JavaScript / TypeScript, etc.')
    ).toEqual([
      'html',
      'css',
      'c',
      'cpp',
      'ci-cd',
      'tcp/ip',
      'javascript',
      'typescript',
    ]);
  });
});

describe('countryOf', () => {
  it.each([
    ['Minneapolis, MN, USA', 'US'],
    ['San Francisco, CA', 'US'],
    ['Toronto, Canada', 'CA'],
    ['Berlin, Germany (CET)', 'DE'],
    ['Paris, France.', 'FR'],
    ['Kyiv (Ukraine)', 'UA'],
    ['Tuzla, Bosnia and Herzegovina', 'BA'],
    ['Kalamazoo, Michigan USA', 'US'],
    ['London, UK', 'GB'],
    ['Pune, India (IST, UTC+5:30)', 'IN'],
  ])('%s → %s', (location, code) => {
    expect(countryOf(location)).toBe(code);
  });

  it('names no country for a region or "remote"', () => {
    expect(countryOf('Europe (CET)')).toBeNull();
    expect(countryOf('remote')).toBeNull();
  });
});

describe('skillSupply', () => {
  const job = (month: string, skills: string[]): TrendPost => ({
    id: Math.random(),
    month,
    day: 0,
    company: 'Co',
    remote: 'onsite',
    seniority: 'senior',
    salaryMin: null,
    salaryMax: null,
    visa: 'no',
    countryCode: 'US',
    skills,
  });
  const seeker = (month: string, skills: string[]): SeekerPost => ({
    month,
    day: 0,
    skills,
    remote: 'yes',
    relocate: 'no',
    country: null,
  });

  it('leaves out kinds of work, which the two sides word differently', () => {
    const posts = Array.from({ length: 20 }, () =>
      job('2026-11', ['ai', 'rust'])
    );
    const seekers = Array.from({ length: 20 }, () =>
      seeker('2026-11', ['ai', 'rust'])
    );
    expect(skillSupply(posts, seekers).map((s) => s.key)).toEqual(['rust']);
  });

  it('puts seekers per job post side by side, over the same months', () => {
    const posts = [
      ...Array.from({ length: 10 }, () => job('2026-11', ['rust', 'react'])),
      // A month with no seekers imported doesn't count.
      ...Array.from({ length: 50 }, () => job('2026-10', ['react'])),
    ];
    const seekers = [
      ...Array.from({ length: 40 }, () => seeker('2026-11', ['react'])),
      ...Array.from({ length: 10 }, () => seeker('2026-11', ['rust'])),
    ];
    expect(skillSupply(posts, seekers)).toEqual([
      { key: 'react', name: 'React', jobs: 10, seekers: 40, perJob: 4 },
      { key: 'rust', name: 'Rust', jobs: 10, seekers: 10, perJob: 1 },
    ]);
  });
});
