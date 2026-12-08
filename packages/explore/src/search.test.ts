import { describe, expect, it } from 'vitest';
import { lastModifiedOf, toEntry } from './listing';
import { popularSkills } from './popular';
import { search } from './search';

const person = (username: string, keywords: string[]) =>
  toEntry({
    username,
    resume: { basics: { name: username }, skills: [{ name: 'All', keywords }] },
    updatedAt: null,
  });

describe('popularSkills', () => {
  it('shows each skill as most people write it, without compounds', () => {
    const all = [
      person('a', ['python', 'Go']),
      person('b', ['Python', 'JavaScript / TypeScript']),
      person('c', ['Python', 'JavaScript / TypeScript']),
    ].flatMap((e) => e ?? []);
    expect(popularSkills(all)).toEqual(['Python', 'Go']);
  });

  it('counts one skill however it is spelled, once per person', () => {
    const all = [
      person('a', ['Node', 'Node.js', 'Go']),
      person('b', ['NodeJS', 'Go']),
      person('c', ['node.js']),
    ].flatMap((e) => e ?? []);
    expect(popularSkills(all)).toEqual(['Node.js', 'Go']);
  });
});

describe('lastModifiedOf', () => {
  const now = Date.parse('2026-10-26T00:00:00Z');
  it('trusts a real date and nothing else', () => {
    expect(lastModifiedOf('2025-03-04', now)?.toISOString()).toBe(
      '2025-03-04T00:00:00.000Z'
    );
    expect(lastModifiedOf('2017-12-24T15:53:00', now)).toBeNull();
    expect(lastModifiedOf('2030-01-01', now)).toBeNull();
    expect(lastModifiedOf('soon', now)).toBeNull();
    expect(lastModifiedOf(undefined, now)).toBeNull();
  });
});

describe('matching words', () => {
  const all = [
    person('ada', ['Java', 'Spring', 'AWS']),
    person('bo', ['JavaScript', 'React']),
    person('cy', ['C', 'C++', 'Embedded']),
    person('di', ['Golang', 'Kubernetes']),
    person('ed', ['Laws of motion', 'Google Docs', 'CSS']),
    person('gil', ['ReactJS', 'Python3']),
    person('fay', [
      'Excel',
      'Word',
      'Outlook',
      'Teams',
      'Jira',
      'Slack',
      'Zoom',
      'Figma',
      'Docker',
      'AWS',
    ]),
  ].flatMap((e) => e ?? []);
  const who = (q: string) =>
    search(all, [], q, 1).people.map((p) => p.username);

  it('matches whole words, not letters inside them', () => {
    expect(who('aws').sort()).toEqual(['ada', 'fay']);
    expect(who('c')).toEqual(['cy']);
    expect(who('go')).toEqual(['di']); // golang, not Google
  });

  it('finds other spellings of a skill, not other words', () => {
    expect(who('java')).toEqual(['ada']);
    expect(who('golang')).toEqual(['di']);
    expect(who('kube')).toEqual(['di']); // a name Kubernetes goes by
    expect(who('react')).toEqual(['bo', 'gil']);
  });

  it('finds a skill by any name it goes by, whichever was written', () => {
    const more = [
      ...all,
      person('hal', ['Node.js', 'Machine Learning']),
      person('ivy', ['NodeJS']),
      person('jo', ['node']),
    ].flatMap((e) => e ?? []);
    const found = (q: string) =>
      search(more, [], q, 1)
        .people.map((p) => p.username)
        .sort();
    for (const q of ['node', 'nodejs', 'node.js'])
      expect(found(q), q).toEqual(['hal', 'ivy', 'jo']);
    expect(found('js')).toEqual(['bo']);
    expect(found('k8s')).toEqual(['di']);
    expect(found('reactjs')).toEqual(['bo', 'gil']);
    expect(found('ml')).toEqual(['hal']);
    expect(found('java')).toEqual(['ada']);
    expect(found('c')).toEqual(['cy']);
  });

  it('shows the skill a search named by another name first', () => {
    const hal = search(
      [person('hal', ['Excel', 'Word', 'Node.js'])].flatMap((e) => e ?? []),
      [],
      'nodejs',
      1
    ).people[0];
    expect(hal?.skills[0]).toBe('Node.js');
  });

  it('keeps the symbols skills are spelled with', () => {
    expect(who('c++')).toEqual(['cy']);
  });

  it('shows the skills a search matched first', () => {
    const fay = search(all, [], 'aws', 1).people.find(
      (p) => p.username === 'fay'
    );
    expect(fay?.skills[0]).toBe('AWS');
    expect(fay?.skills).toHaveLength(8);
  });
});

describe('older field names', () => {
  it('lists a headline as the label and company as an employer', () => {
    const entry = toEntry({
      username: 'old',
      resume: {
        basics: { name: 'Ada', headline: 'Analyst' },
        work: [{ company: 'Engines' }],
      },
      updatedAt: null,
    });
    expect(entry?.listing.label).toBe('Analyst');
  });
});

describe('ranking', () => {
  const titled = (username: string, label: string, keywords: string[]) =>
    toEntry({
      username,
      resume: {
        basics: { name: username, label },
        skills: [{ name: 'All', keywords }],
      },
      updatedAt: null,
    });
  it('puts the headline and the first-listed skills before a passing mention', () => {
    const all = [
      titled('radio', 'Wireless Engineer', [
        'RF',
        'Matlab',
        'Linux',
        'C',
        'Python',
      ]),
      titled('lead', 'Data Engineer', ['Python', 'SQL', 'Spark']),
      titled('dev', 'Python Developer', [
        'Django',
        'Postgres',
        'Docker',
        'Python',
      ]),
    ].flatMap((e) => e ?? []);
    expect(search(all, [], 'python', 1).people.map((p) => p.username)).toEqual([
      'dev',
      'lead',
      'radio',
    ]);
  });

  it('puts the phrase searched for, in a headline, before its words apart', () => {
    const all = [
      titled('apart', 'Software Engineer', ['Data', 'Engineer', 'Azure']),
      titled('phrase', 'Senior Data Engineer', ['SQL', 'Python']),
    ].flatMap((e) => e ?? []);
    expect(
      search(all, [], 'data engineer', 1).people.map((p) => p.username)
    ).toEqual(['phrase', 'apart']);
  });
});

describe('when nobody matches every word', () => {
  const all = [
    person('both', ['Rust', 'Go', 'Kafka']),
    person('rust', ['Rust', 'Linux']),
    person('go', ['Go', 'Kafka']),
    person('none', ['Excel']),
  ].flatMap((e) => e ?? []);

  it('shows who matches the most words, marked partial', () => {
    const results = search(all, [], 'rust kafka cobol', 1);
    expect(results.partial).toBe(true);
    const names = results.people.map((p) => p.username);
    // Two words before one; nobody with none.
    expect(names[0]).toBe('both');
    expect([...names].sort()).toEqual(['both', 'go', 'rust']);
  });

  it('is not partial when someone matches every word', () => {
    const results = search(all, [], 'rust kafka', 1);
    expect(results.partial).toBeUndefined();
    expect(results.people.map((p) => p.username)).toEqual(['both']);
  });

  it('finds nobody for one word nobody has', () => {
    const results = search(all, [], 'cobol', 1);
    expect(results.partial).toBeUndefined();
    expect(results.total).toBe(0);
  });
});
