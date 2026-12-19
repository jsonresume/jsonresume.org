// @vitest-environment node
import { JobNotFound, type JobsStatus } from '@repo/api';
import { HiringTrendsService } from '@repo/hiring-trends';
import { JobBoard } from '@repo/jobs';
import { Effect, Layer } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import type { RouterContext } from '../src/routes/root';
import { createJobPages } from './jobPages';

const unused = Effect.die('not used by a job page');
type Found = Effect.Success<ReturnType<JobBoard['Service']['job']>>;

const run = (modelRefused: number | undefined): JobsStatus => ({
  lastRun: {
    startedAt: '2026-12-19T02:18:43.536Z',
    finishedAt: '2026-12-19T02:18:46.945Z',
    ok: true,
    stats: modelRefused === undefined ? { fetched: 462 } : { modelRefused },
    error: null,
  },
  lastSuccessAt: '2026-12-19T02:18:46.945Z',
  open: 395,
  pending: 15,
});

/** Job pages over a board whose last run refused `modelRefused` posts. */
const pages = (modelRefused: number | undefined, found = true) => {
  const seen: RouterContext[] = [];
  let reads = 0;
  const services = Layer.mergeAll(
    Layer.succeed(
      HiringTrendsService,
      HiringTrendsService.of({
        overview: unused,
        skill: () => unused,
        skillKeys: Effect.succeed([]),
        industry: () => unused,
        industryKeys: unused,
        country: () => unused,
        countryCodes: unused,
        market: () => unused,
        seekersThread: unused,
        months: unused,
        month: () => unused,
      })
    ),
    Layer.succeed(
      JobBoard,
      JobBoard.of({
        board: unused,
        // Only what the page reads here: its id and skills.
        job: (id) =>
          found
            ? Effect.succeed({ id, skills: [] } as unknown as Found)
            : Effect.fail(new JobNotFound()),
        document: () => unused,
        company: () => unused,
        find: () => unused,
        status: Effect.sync(() => {
          reads += 1;
          return run(modelRefused);
        }),
      })
    )
  );
  const made = createJobPages(async (_request, context) => {
    seen.push(context);
    return new Response('page');
  }, services);
  const open = (id = 41) =>
    made.job(new Request(`https://jsonresume.org/jobs/${id}`));
  return { made, open, seen, reads: () => reads };
};

let dispose: (() => Promise<void>) | undefined;
afterEach(async () => {
  await dispose?.();
  dispose = undefined;
});

describe('job pages while the model account refuses work', () => {
  it('say so when the last run had posts the model refused', async () => {
    const p = pages(17);
    dispose = p.made.dispose;
    await p.open();
    expect(p.seen[0]?.jobModelOut).toBe(true);
  });

  it('offer Pathways when it refused none, or the run says nothing', async () => {
    for (const refused of [0, undefined]) {
      const p = pages(refused);
      await p.open();
      expect(p.seen[0]?.jobModelOut).toBe(false);
      await p.made.dispose();
    }
  });

  it('read the run once for many pages', async () => {
    const p = pages(17);
    dispose = p.made.dispose;
    await p.open(41);
    await p.open(42);
    await p.open(43);
    expect(p.reads()).toBe(1);
    expect(p.seen.map((c) => c.jobModelOut)).toEqual([true, true, true]);
  });

  it("don't read it for a job that isn't there", async () => {
    const p = pages(17, false);
    dispose = p.made.dispose;
    const res = await p.open();
    expect(res.status).toBe(404);
    expect(p.reads()).toBe(0);
  });
});
