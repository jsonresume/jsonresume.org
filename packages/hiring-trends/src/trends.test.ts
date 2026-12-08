import { describe, expect, it } from 'vitest';
import { monthTrends } from './months';
import { hiringTrends } from './overview';
import { addMonths, companyKey, payOf, quantile, type TrendPost } from './post';
import { skillTrend } from './skillTrend';
import { resumeSkillNames, skillsMarket } from './market';
import { namedTrends, spellingCounter } from './names';
import { skillCardHtml, trendsCardHtml } from './card';
import { skillSlug, slugName } from './slug';
import { trendsSummary } from './summary';

let id = 0;
const post = (month: string, over: Partial<TrendPost> = {}): TrendPost => ({
  id: ++id,
  month,
  day: 0,
  company: `Co ${id}`,
  remote: 'onsite',
  seniority: 'senior',
  salaryMin: null,
  salaryMax: null,
  visa: 'unspecified',
  countryCode: 'US',
  skills: [],
  ...over,
});
const many = (n: number, month: string, over: Partial<TrendPost> = {}) =>
  Array.from({ length: n }, () => post(month, over));

describe('helpers', () => {
  it('reads pay as the middle of a range, or the one number', () => {
    expect(
      payOf(post('2026-01', { salaryMin: 100_000, salaryMax: 140_000 }))
    ).toBe(120_000);
    expect(payOf(post('2026-01', { salaryMax: 90_000 }))).toBe(90_000);
    expect(payOf(post('2026-01'))).toBeNull();
  });

  it('moves months across years, and compares companies loosely', () => {
    expect(addMonths('2026-01', -12)).toBe('2025-01');
    expect(addMonths('2025-12', 1)).toBe('2026-01');
    expect(companyKey('Acme, Inc.')).toBe(companyKey('ACME'));
    expect(quantile([10, 20, 30, 40], 0.5)).toBe(25);
  });

  it('turns skills into paths and back', () => {
    expect(skillSlug('machine learning')).toBe('machine-learning');
    expect(slugName(skillSlug('c++'))).toBe('c++');
  });
});

describe('monthTrends', () => {
  it('counts each thread, its early posts, gaps and new companies', () => {
    const posts = [
      ...[
        '2025-01',
        '2025-02',
        '2025-03',
        '2025-04',
        '2025-05',
        '2025-06',
      ].flatMap((m) => [post(m, { company: 'Old' })]),
      post('2025-08', { company: 'Old', day: 1 }),
      post('2025-08', { company: 'New', day: 9, remote: 'remote_global' }),
    ];
    const { months, gaps } = monthTrends(posts, 5);
    expect(gaps).toEqual(['2025-07']);
    const august = months.find((m) => m.month === '2025-08');
    expect(august).toMatchObject({
      posts: 2,
      early: 1,
      companies: 2,
      newCompanies: 1,
      remote: { onsite: 1, anywhere: 1 },
    });
    // Early months can't tell new companies from old.
    expect(months[0]?.newCompanies).toBeNull();
    // The newest thread, open five days, is still in progress.
    expect(august?.complete).toBe(false);
  });
});

describe('hiringTrends', () => {
  const months = [
    '2025-01',
    '2025-02',
    '2025-03',
    '2026-01',
    '2026-02',
    '2026-03',
  ];
  const posts = months.flatMap((m) => {
    const recent = m.startsWith('2026');
    return [
      ...many(10, m, { skills: recent ? ['rust'] : ['perl'] }),
      ...many(10, m, {
        skills: ['python'],
        salaryMin: recent ? 150_000 : 100_000,
        salaryMax: recent ? 170_000 : 120_000,
      }),
    ];
  });
  const trends = hiringTrends(posts, 40, new Date('2026-04-10'));

  it('describes the last three complete months against a year before', () => {
    expect(trends.window).toEqual({
      from: '2026-01',
      to: '2026-03',
      posts: 60,
    });
    expect(trends.rising.map((s) => s.key)).toEqual(['rust']);
    expect(trends.falling.map((s) => s.key)).toEqual(['perl']);
    const python = trends.skills.find((s) => s.key === 'python');
    expect(python).toMatchObject({ share: 0.5, before: 0.5, posts: 30 });
  });

  it('gives pay by level from the last six complete months', () => {
    expect(trends.pay).toEqual([
      {
        seniority: 'senior',
        median: 135_000,
        p25: 110_000,
        p75: 160_000,
        n: 60,
      },
    ]);
  });

  it('has a page for a skill with enough posts, and none for one without', () => {
    const rust = skillTrend(posts, 'rust', 40, 7);
    expect(rust?.current).toMatchObject({ posts: 30, share: 0.5, before: 0 });
    expect(rust?.resumes).toBe(7);
    expect(rust?.months.find((m) => m.month === '2025-01')?.posts).toBe(0);
    expect(skillTrend(posts, 'cobol', 40, 0)).toBeUndefined();
  });

  it('lists alongside a skill only skills with a page of their own', () => {
    const paired = ['2026-01', '2026-02', '2026-03'].flatMap((m) => [
      ...many(10, m, { skills: ['rust', 'go'] }),
      ...many(2, m, { skills: ['rust', 'nim'] }),
    ]);
    const all = skillTrend(paired, 'rust', 40, 0);
    expect(all?.together.map((s) => s.key)).toEqual(['go', 'nim']);
    const linked = skillTrend(paired, 'rust', 40, 0, [], [], (k) => k === 'go');
    expect(linked?.together.map((s) => s.key)).toEqual(['go']);
  });
});

describe('skill names', () => {
  it('shows a skill the alias list lacks as posts usually spell it', () => {
    const spellings = spellingCounter();
    for (const written of [
      'Vector databases',
      'Vector databases',
      'vector databases',
      'TypeScript',
    ])
      spellings.add(written.toLowerCase(), written);
    const names = spellings.names();
    expect(names.get('vector databases')).toBe('Vector databases');
    // Known skills keep the alias list's own name.
    expect(names.has('typescript')).toBe(false);
    const trends = hiringTrends(
      many(10, '2026-01', { skills: ['vector databases'] }),
      40,
      new Date('2026-03-10')
    );
    expect(namedTrends(trends, names).skills[0]?.name).toBe('Vector databases');
  });
});

describe('skillsMarket', () => {
  it('reads a resume’s skill names and keywords', () => {
    expect(
      resumeSkillNames({
        skills: [
          { name: 'Web', keywords: ['React', 'TypeScript'] },
          { name: 'Rust' },
          'junk',
        ],
      })
    ).toEqual(['Web', 'React', 'TypeScript', 'Rust']);
    expect(resumeSkillNames(null)).toEqual([]);
  });

  it('puts each skill in the market, most asked for first', () => {
    const months = [
      '2025-01',
      '2025-02',
      '2025-03',
      '2026-01',
      '2026-02',
      '2026-03',
    ];
    const posts = months.flatMap((m) =>
      many(10, m, {
        skills: m.startsWith('2026') ? ['rust', 'go'] : ['go'],
        salaryMin: 150_000,
        salaryMax: 170_000,
      })
    );
    const seekers = ['2026-01', '2026-02', '2026-03'].flatMap((month) =>
      Array.from({ length: 20 }, () => ({
        month,
        day: 0,
        skills: ['go'],
        remote: 'yes',
        relocate: 'no',
        country: null,
      }))
    );
    const market = skillsMarket(
      posts,
      seekers,
      40,
      ['Golang', 'Rust', 'COBOL'],
      new Set(['rust'])
    );
    expect(market.window).toEqual({
      from: '2026-01',
      to: '2026-03',
      posts: 30,
    });
    expect(
      market.skills.map((s) => [
        s.key,
        s.posts,
        s.share,
        s.before,
        s.perJob,
        s.payMedian,
        s.tracked,
      ])
    ).toEqual([
      ['go', 30, 1, 1, 2, 160_000, false],
      ['rust', 30, 1, 0, null, 160_000, true],
      ['cobol', 0, 0, 0, null, null, false],
    ]);
  });
});

describe('trendsSummary', () => {
  it('says the last complete month in numbers, against a year before', () => {
    const months = [
      '2025-01',
      '2025-02',
      '2025-03',
      '2026-01',
      '2026-02',
      '2026-03',
    ];
    const posts = months.flatMap((m) =>
      many(m.startsWith('2026') ? 20 : 40, m, {
        remote: 'remote_global',
        skills: m.startsWith('2026') ? ['rust'] : ['perl'],
        salaryMin: 150_000,
        salaryMax: 170_000,
      })
    );
    const seekers = Array.from({ length: 50 }, () => ({
      month: '2026-03',
      day: 0,
      skills: [],
      remote: 'yes',
      relocate: 'no',
      country: null,
    }));
    const text = trendsSummary(
      hiringTrends(posts, 40, new Date('2026-04-10'), seekers)
    );
    expect(text[0]).toBe(
      'March 2026: 20 job posts from 20 companies, down 50% on March 2025.'
    );
    expect(text[1]).toBe(
      '50 people posted that they were looking for work: 2.5 for every job post.'
    );
    expect(text[2]).toBe(
      '100% of the jobs that say where they are can be done remotely, 100% from anywhere.'
    );
    expect(text[3]).toBe(
      'Rust is asked for most (100% of posts), up from 0% a year before.'
    );
    expect(text[4]).toBe(
      'Senior roles that state pay offer $160k a year at the median.'
    );
    expect(trendsSummary(hiringTrends([], 0, new Date()))).toEqual([]);
  });
});

describe('trendsCardHtml', () => {
  it('draws the last complete month, or nothing without one', () => {
    const months = ['2025-03', '2026-02', '2026-03'];
    const posts = months.flatMap((m) =>
      many(m === '2026-03' ? 10 : 20, m, { remote: 'remote_region' })
    );
    const html = trendsCardHtml(
      hiringTrends(posts, 40, new Date('2026-04-10'))
    );
    expect(html).toContain('Hiring on Hacker News, March 2026');
    expect(html).toContain(
      '<b>10</b><span>job posts</span><i>−50% on a year before</i>'
    );
    expect(html).toContain('<b>100%</b><span>remote</span>');
    expect(trendsCardHtml(hiringTrends([], 0, new Date()))).toBeUndefined();
  });
});

describe('skillCardHtml', () => {
  it('draws a skill, escaped, through the last complete month', () => {
    const months = ['2025-03', '2026-02', '2026-03', '2026-04'];
    const posts = months.flatMap((m) =>
      many(20, m, { skills: ['rust'], salaryMin: 150_000, salaryMax: 170_000 })
    );
    const rust = skillTrend(posts, 'rust', 3, 0);
    if (!rust) throw new Error('rust should have a trend');
    const html = skillCardHtml(
      { ...rust, name: 'Rust <3' },
      '/jobs/trends/rust',
      '2026-03'
    );
    expect(html).toContain('Rust &lt;3 jobs on Hacker News');
    expect(html).toContain('<b>$160k</b><span>median stated pay</span>');
    expect(html).toContain('March 2025 to March 2026');
    expect(html).toContain('jsonresume.org/jobs/trends/rust');
    // The thread in progress (April, 3 days in) is marked, and left off
    // the card's chart without being told the month.
    expect(rust.months.map((m) => m.complete)).toEqual([
      true,
      true,
      true,
      false,
    ]);
    expect(skillCardHtml(rust, '/jobs/trends/rust')).toContain(
      'March 2025 to March 2026'
    );
  });
});
