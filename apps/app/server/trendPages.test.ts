// @vitest-environment node
import { SkillNotTracked, type SkillTrend } from '@repo/api';
import { HiringTrendsService } from '@repo/hiring-trends';
import { skillKey } from '@repo/jobs';
import { Effect, Layer } from 'effect';
import { afterAll, expect, it } from 'vitest';
import { createTrendPages } from './trendPages';

const unused = Effect.die('not used here');
const pages = createTrendPages(
  async () => new Response('page'),
  Layer.succeed(
    HiringTrendsService,
    HiringTrendsService.of({
      overview: unused,
      // Found by any name the skill goes by, as the real service does.
      skill: (slug) => {
        const key = skillKey(decodeURIComponent(slug).replace(/-/g, ' '));
        return ['gpus', 'full stack', 'python', 'ci-cd'].includes(key)
          ? Effect.succeed({ key } as unknown as SkillTrend)
          : Effect.fail(new SkillNotTracked({ key }));
      },
      skillKeys: unused,
      industry: () => unused,
      industryKeys: unused,
      country: () => unused,
      countryCodes: unused,
      market: () => unused,
      seekersThread: unused,
      months: unused,
      month: () => unused,
    })
  )
);
afterAll(() => pages.dispose());

const get = (path: string) => pages.skill(new Request(`https://x.test${path}`));

it('sends another name for a skill to its one page, keeping the query', async () => {
  for (const [from, to] of [
    ['/jobs/trends/gpu', '/jobs/trends/gpus'],
    ['/jobs/trends/fullstack', '/jobs/trends/full-stack'],
    ['/jobs/trends/Python?ref=x', '/jobs/trends/python?ref=x'],
    ['/jobs/trends/cicd', '/jobs/trends/ci-cd'],
  ] as const) {
    const response = await get(from);
    expect(response.status, from).toBe(301);
    expect(response.headers.get('location')).toBe(to);
  }
});

it('serves the skill at its own slug, and 404s one it does not track', async () => {
  expect((await get('/jobs/trends/gpus')).status).toBe(200);
  expect((await get('/jobs/trends/full-stack')).status).toBe(200);
  // A key with a hyphen: once to itself, it looped (2026-12-18).
  expect((await get('/jobs/trends/ci-cd')).status).toBe(200);
  expect((await get('/jobs/trends/cobol')).status).toBe(404);
});
