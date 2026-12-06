import { afterEach, describe, expect, it } from 'vitest';
import { testServer } from './test/server';

let server: ReturnType<typeof testServer>;
afterEach(() => server?.dispose());

/** n parsed posts in a thread opened on the 1st of `month`. */
const seed = async (month: string, n: number, skills: string[]) => {
  const thread = Number(month.replace('-', ''));
  for (let i = 0; i < n; i++) {
    const parsed = JSON.stringify({
      title: 'Engineer',
      company: `Company ${i}`,
      remote: i % 2 ? 'remote_global' : 'onsite',
      seniority: 'senior',
      salaryMin: 120000,
      salaryMax: 160000,
      visa: 'unspecified',
      countryCode: 'US',
      skills: skills.map((name) => ({ name, keywords: [] })),
    });
    await server.sql`
      INSERT INTO app.jobs (id, thread_id, author, html, posted_at, parsed, parsed_at)
      VALUES (${thread * 1000 + i}, ${thread}, ${'hn'}, ${'<p>post</p>'},
              ${`${month}-01T16:00:00Z`}::timestamptz + ${`${i} minutes`}::interval,
              ${parsed}::jsonb, now())`;
  }
};

describe('hiring trends', () => {
  it('serves the market month by month, and a page per skill', async () => {
    server = testServer();
    for (const month of ['2026-01', '2026-02', '2026-03'])
      await seed(month, 20, ['Rust', 'PostgreSQL']);

    const trends = await (await server.fetch('/api/trends')).json();
    expect(trends.months.map((m: { month: string }) => m.month)).toEqual([
      '2026-01',
      '2026-02',
      '2026-03',
    ]);
    expect(trends.months[0]).toMatchObject({
      posts: 20,
      companies: 20,
      remote: { onsite: 10, anywhere: 10 },
      payStated: 20,
      payMedian: 140000,
    });
    expect(trends.skills.map((s: { key: string }) => s.key)).toContain('rust');

    const rust = await server.fetch('/api/trends/skills/rust');
    expect(rust.status).toBe(200);
    expect(await rust.json()).toMatchObject({
      key: 'rust',
      name: 'Rust',
      together: [{ key: 'postgresql', share: 1 }],
    });
    expect((await server.fetch('/api/trends/skills/cobol')).status).toBe(404);
    // Test posts carry no company facts: no industry has a page.
    expect((await server.fetch('/api/trends/industries/fintech')).status).toBe(
      404
    );
    // Every post is based in the US: 60 in the window, enough for a page.
    expect(trends.countries).toEqual(['US']);
    const us = await server.fetch('/api/trends/countries/united-states');
    expect(us.status).toBe(200);
    expect(await us.json()).toMatchObject({ code: 'US', local: 60 });
    expect((await server.fetch('/api/trends/countries/atlantis')).status).toBe(
      404
    );
    // A month's thread on its own.
    const march = await server.fetch('/api/trends/months/2026-03');
    expect(march.status).toBe(200);
    const m = await march.json();
    expect(m).toMatchObject({
      month: '2026-03',
      figures: { posts: 20 },
      previous: { month: '2026-02', posts: 20 },
      skills: [{ key: 'postgresql', share: 1, before: 1 }, { key: 'rust' }],
    });
    expect(m.companies).toHaveLength(20);
    expect(m.companies[0]).toEqual({
      name: 'Company 0',
      posts: 1,
      slug: 'company-0',
    });
    for (const month of ['2025-03', '2026-13'])
      expect((await server.fetch(`/api/trends/months/${month}`)).status).toBe(
        404
      );
  });

  it('puts the signed-in user’s skills in the market', async () => {
    server = testServer();
    for (const month of ['2026-01', '2026-02', '2026-03'])
      await seed(month, 20, ['Rust', 'PostgreSQL']);
    expect((await server.fetch('/api/me/trends')).status).toBe(401);
    await server.post('/api/auth/signup', {
      email: 'ada@example.com',
      password: 'correct horse battery',
      username: 'ada',
    });
    await server.fetch('/api/account/resume', {
      method: 'PUT',
      body: JSON.stringify({
        resume: {
          basics: { name: 'Ada' },
          skills: [{ name: 'Systems', keywords: ['Rust', 'COBOL'] }],
        },
      }),
    });
    const market = await (await server.fetch('/api/me/trends')).json();
    expect(
      market.skills.map((s: { key: string; posts: number }) => [s.key, s.posts])
    ).toEqual([
      ['rust', 60],
      ['cobol', 0],
      ['systems', 0],
    ]);

    // Their "Who wants to be hired?" post, and the thread to post it in.
    await server.sql`
      INSERT INTO app.hn_threads (id, kind, month, posts)
      VALUES (50716605, 'seekers', '2026-12', 0), (50338726, 'seekers', '2026-11', 600)`;
    const post = await (
      await server.fetch('/api/me/trends/seeking-post')
    ).json();
    expect(post.text).toContain('Technologies: Systems, Rust, COBOL');
    expect(post.text).toContain('Résumé/CV: https://jsonresume.org/@ada');
    expect(post.gaps).toEqual(['location', 'remote', 'relocate', 'email']);
    expect(post.thread).toEqual({
      month: '2026-12',
      url: 'https://news.ycombinator.com/item?id=50716605',
    });
  });
});
