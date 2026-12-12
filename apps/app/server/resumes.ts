import type { ApiKeys, RateLimiter } from '@repo/accounts';
import { retryLostConnection } from '@repo/database';
import { resumeProblemStatus } from '@repo/domain';
import { Analytics, clientFrom } from '@repo/analytics';
import type { Profiles } from '@repo/profiles';
import type { ResumePdf } from '@repo/resume-pdf';
import {
  describeProblem,
  resumeOutcome,
  type ResumeOutcome,
} from '@repo/resume-host';
import { Effect, type Layer, ManagedRuntime } from 'effect';
import { randomUUID } from 'node:crypto';
import type { RouterContext } from '../src/routes/root';
import { bareName } from './bareNames';
import { familiarPath } from './familiarPaths';
import { strayPunctuation } from './strayPunctuation';
import { isOwner } from './owner';
import { gateRead } from './readers';

/** The app's live renderer: a request and router context in, a page out. */
export type Render = (
  request: Request,
  context: RouterContext
) => Promise<Response>;

/**
 * Count a .json, .yaml, .txt, .md, .docx or .pdf read, not by its signed-in
 * owner (as page views aren't); themed pages count themselves.
 */
const recordRead = (
  read: NonNullable<Extract<ResumeOutcome, { _tag: 'Respond' }>['read']>,
  request: Request,
  reader?: string
) =>
  Effect.gen(function* () {
    if (yield* isOwner(request, read.username)) return;
    const analytics = yield* Analytics;
    yield* analytics.view(
      {
        id: randomUUID(),
        username: read.username,
        kind: read.format,
        theme: null,
        referrer: request.headers.get('referer'),
      },
      // A keyed reader is counted by its key's name (Downloaded by).
      clientFrom((name) =>
        name === 'user-agent' && reader
          ? `${reader.replace(/[\s/]+/g, '-')}/api-key`
          : request.headers.get(name)
      )
    );
  });

/** The Hono path pattern for /@username and /@username.ext. */
export const resumePath = '/:handle{@[^/]+}';

/** /@username/<variant>(.ext); /@username/timeline passes on to its page. */
export const variantPath =
  '/:handle{@[^/]+}/:variant{[a-zA-Z0-9][a-zA-Z0-9.-]*}';

/**
 * Serves /@username: the resume (@repo/resume-host), or the reason there is
 * none, as the app's page for themed requests and as JSON for data formats.
 * Paths that aren't a username pass through (undefined).
 */
export function createResumeHandler<E>(
  render: Render,
  services: Layer.Layer<
    Profiles | Analytics | ResumePdf | ApiKeys | RateLimiter,
    E
  >,
  options: { memoMap?: Layer.MemoMap } = {}
) {
  const runtime = ManagedRuntime.make(services, options);
  // Every read below rides out a database restart (retryLostConnection);
  // the view count, a write, does not.

  const fetch = async (request: Request): Promise<Response | undefined> => {
    const gate = await runtime.runPromise(
      retryLostConnection(gateRead(request))
    );
    if (gate._tag === 'Refused') return gate.response;
    const reader = gate._tag === 'Keyed' ? gate.reader : undefined;
    const url = new URL(request.url);
    let outcome = await runtime.runPromise(
      retryLostConnection(resumeOutcome(url))
    );
    // Not published yet, or private: its owner still sees it (the dashboard
    // links its page and downloads), kept out of search and the counts.
    let unlisted = false;
    if (
      outcome?._tag === 'Problem' &&
      (outcome.problem.kind === 'unpublished' ||
        outcome.problem.kind === 'private') &&
      (await runtime.runPromise(
        retryLostConnection(isOwner(request, outcome.problem.username))
      ))
    ) {
      outcome = await runtime.runPromise(
        retryLostConnection(resumeOutcome(url, { owner: true }))
      );
      unlisted = true;
    }
    if (outcome === undefined) return undefined;
    if (outcome._tag === 'Respond') {
      if (outcome.read && !unlisted)
        runtime.runFork(recordRead(outcome.read, request, reader));
      if (!unlisted) return outcome.response;
      const response = new Response(outcome.response.body, outcome.response);
      response.headers.set('x-robots-tag', 'noindex');
      return response;
    }

    const { problem } = outcome;
    const status = resumeProblemStatus(problem);
    const headers = new Headers({
      'cache-control': 'no-store',
      'access-control-allow-origin': '*',
    });
    if (status === 503) headers.set('retry-after', '60');
    if (!outcome.page) {
      const error = { code: problem.kind, message: describeProblem(problem) };
      return Response.json({ error }, { status, headers });
    }
    const page = await render(request, {
      resumeProblem: problem,
      resumeOwner: unlisted,
    });
    page.headers.forEach((value, name) => {
      if (!headers.has(name)) headers.set(name, value);
    });
    return new Response(page.body, { status, headers });
  };

  /**
   * After everything else missed: a link with a sentence's punctuation on
   * its end (strayPunctuation), another site's page name such as /login
   * (familiarPaths), or /name without the @ (bareNames).
   */
  const bare = (request: Request) =>
    Promise.resolve(strayPunctuation(request) ?? familiarPath(request)).then(
      (moved) =>
        moved ?? runtime.runPromise(retryLostConnection(bareName(request)))
    );

  return { fetch, bare, dispose: () => runtime.dispose() };
}
