import { Effect, Exit } from 'effect';
import { expect, it } from 'vitest';
import { type Fit, FitFailed, type FitJob, fitInChunks } from './fitter';

const jobs: ReadonlyArray<FitJob> = Array.from({ length: 60 }, (_, i) => ({
  id: i + 1,
  company: `Co ${i + 1}`,
  text: 'A job',
}));

const scored = (list: ReadonlyArray<FitJob>): ReadonlyArray<Fit> =>
  list.map((j) => ({ id: j.id, score: 50, role: 'Engineer', why: 'fits' }));

/** Answers each chunk, failing the ones `fails` picks; counts the calls. */
const model = (
  fails: (call: number, list: ReadonlyArray<FitJob>) => boolean
) => {
  let calls = 0;
  const score = (_candidate: string, list: ReadonlyArray<FitJob>) => {
    calls += 1;
    return fails(calls, list)
      ? Effect.fail(new FitFailed({ message: 'network error' }))
      : Effect.succeed(scored(list));
  };
  return { score, calls: () => calls };
};

it('asks again for a chunk that failed, keeping the others', async () => {
  // The chunk holding job 30 fails the first time only.
  const m = model((call, list) => call <= 3 && list.some((j) => j.id === 30));
  const fits = await Effect.runPromise(fitInChunks(m.score)('cv', jobs));
  expect(fits.map((f) => f.id).sort((a, b) => a - b)).toEqual(
    jobs.map((j) => j.id)
  );
  expect(m.calls()).toBe(4);
});

it('keeps what was judged when a chunk fails twice', async () => {
  const m = model((_call, list) => list.some((j) => j.id === 30));
  const fits = await Effect.runPromise(fitInChunks(m.score)('cv', jobs));
  expect(fits).toHaveLength(35);
  expect(fits.some((f) => f.id === 30)).toBe(false);
});

it('fails only when nothing was judged', async () => {
  const m = model(() => true);
  const exit = await Effect.runPromiseExit(fitInChunks(m.score)('cv', jobs));
  expect(Exit.isFailure(exit)).toBe(true);
});
