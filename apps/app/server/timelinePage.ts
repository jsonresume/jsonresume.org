import { resumeProblemStatus } from '@repo/domain';
import type { Profiles } from '@repo/profiles';
import { timelineOutcome } from '@repo/resume-host';
import { toTimeline } from '@repo/timeline';
import { Clock, Effect, type Layer, ManagedRuntime } from 'effect';
import { isOwner } from './owner';
import type { Render } from './resumes';

/** The Hono path pattern for /@username/timeline. */
export const timelinePath = '/:handle{@[^/]+}/timeline';

/**
 * Serves /@username/timeline: the resume as a timeline, rendered by the
 * app's route with it as router context (src/routes/timeline.tsx), or the
 * page explaining why there is none.
 */
export function createTimelinePage<E>(
  render: Render,
  services: Layer.Layer<Profiles, E>,
  options: { memoMap?: Layer.MemoMap } = {}
) {
  const runtime = ManagedRuntime.make(services, options);
  const fetch = async (request: Request): Promise<Response | undefined> => {
    const url = new URL(request.url);
    const [first, now] = await runtime.runPromise(
      Effect.all([timelineOutcome(url), Clock.currentTimeMillis])
    );
    // Unpublished or private: its owner still sees it, as on /@name (two
    // owners following the dashboard's link were told theirs was private).
    const owner =
      first?._tag === 'Problem' &&
      (first.problem.kind === 'unpublished' ||
        first.problem.kind === 'private') &&
      (await runtime.runPromise(isOwner(request, first.problem.username)));
    const outcome = owner
      ? await runtime.runPromise(timelineOutcome(url, { owner: true }))
      : first;
    if (outcome === undefined) return undefined;
    if (outcome._tag === 'Respond') return outcome.response;
    if (outcome._tag === 'Problem') {
      const page = await render(request, {
        resumeProblem: outcome.problem,
        resumeOwner: owner,
      });
      return new Response(page.body, {
        status: resumeProblemStatus(outcome.problem),
        headers: page.headers,
      });
    }
    const today = new Date(now).toISOString().slice(0, 10);
    const page = await render(request, {
      timeline: {
        username: outcome.username,
        today,
        timeline: toTimeline(outcome.resume, outcome.username, today),
      },
    });
    if (!owner) return page;
    const unlisted = new Response(page.body, page);
    unlisted.headers.set('x-robots-tag', 'noindex');
    return unlisted;
  };
  return { fetch, dispose: () => runtime.dispose() };
}
