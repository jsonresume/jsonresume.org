// @vitest-environment node
import { JobNotFound, type JobsStatus } from '@repo/api';
import { HiringTrendsService } from '@repo/hiring-trends';
import { JobBoard } from '@repo/jobs';
import { Effect, Layer } from 'effect';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RouterContext } from '../src/routes/root';
import { createJobPages } from './jobPages';

const unused = Effect.die('not used by a job page');
type Found = Effect.Success<ReturnType<JobBoard['Service']['job']>>;

/** A run that refused `modelRefused` posts; 'running' has no counts yet. */
type Refused = number | undefined | 'running';

const run = (modelRefused: Refused): JobsStatus => ({
  lastRun: {
    startedAt: '2026-12-19T02:18:43.536Z',
    finishedAt: modelRefused === 'running' ? null : '2026-12-19T02:18:46.945Z',
    ok: true,
    stats:
      modelRefused === undefined || modelRefused === 'running'
        ? { fetched: 462 }
        : { modelRefused },
    error: null,
  },
  lastSuccessAt: '2026-12-19T02:18:46.945Z',
  open: 395,
  pending: 15,
});

/** Job pages over a board whose runs refused these, one per read. */
const pages = (refusals: Refused | ReadonlyArray<Refused>, found = true) => {
  const runs = Array.isArray(refusals) ? refusals : [refusals];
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
          return run(runs[Math.min(reads, runs.length) - 1]);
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
  vi.useRealTimers();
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

  it('read it again after ten minutes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const p = pages([17, 0]);
    dispose = p.made.dispose;
    await p.open();
    vi.advanceTimersByTime(9 * 60_000);
    await p.open();
    vi.advanceTimersByTime(2 * 60_000);
    await p.open();
    expect(p.reads()).toBe(2);
    expect(p.seen.map((c) => c.jobModelOut)).toEqual([true, true, false]);
  });

  it('keep the last answer while a run is still going', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const p = pages([17, 'running']);
    dispose = p.made.dispose;
    await p.open();
    vi.advanceTimersByTime(11 * 60_000);
    await p.open();
    expect(p.reads()).toBe(2);
    expect(p.seen.map((c) => c.jobModelOut)).toEqual([true, true]);
  });

  it("don't read it for a job that isn't there", async () => {
    const p = pages(17, false);
    dispose = p.made.dispose;
    const res = await p.open();
    expect(res.status).toBe(404);
    expect(p.reads()).toBe(0);
  });
});
