import {
  Accounts,
  ApiKeys,
  GithubOAuth,
  OAuth,
  keepingMailer,
  Mailer,
  RateLimiter,
  type GithubIdentity,
  type Mail,
} from '@repo/accounts';
import { PgAccountStore } from '@repo/accounts/sql';
import { fakeGists } from '@repo/accounts/testing';
import { Analytics } from '@repo/analytics';
import { PgAnalyticsStore } from '@repo/analytics/sql';
import { TestDatabase } from '@repo/database/testing';
import { Explore } from '@repo/explore';
import { Feedback } from '@repo/feedback';
import { HiringTrendsService } from '@repo/hiring-trends';
import { embedderFrom, JobBoard, JobMatcher } from '@repo/jobs';
import { Copilot } from '@repo/pathways';
import { Profiles, Usernames } from '@repo/profiles';
import { PgProfileStore } from '@repo/profiles/sql';
import { fakeGithub } from '@repo/profiles/testing';
import { ProductEvents } from '@repo/posthog';
import { Webhooks, WebhookSender } from '@repo/webhooks';
import {
  emptyReply,
  fakeReader,
  testImporter,
} from '@repo/resume-import/testing';
import { PdfFailed, ResumePdf } from '@repo/resume-pdf';
import { Proposals, ResumeVersions, Variants } from '@repo/resume-versions';
import { ConfigProvider, Effect, Layer, ManagedRuntime, Stream } from 'effect';
import { SqlClient } from 'effect/sql';
import { HttpRouter, HttpServer } from 'effect/http';
import { apiRoutes } from '../index';
import { plainCareers } from '@repo/careers/testing';

/**
 * The whole API as a web handler over a fresh in-memory Postgres, with
 * GitHub (gists and OAuth) faked and mail captured. `fetch` keeps cookies
 * between calls, like a browser would.
 */
export function testServer() {
  const github = fakeGithub();
  github.state.users.set('ghosty', {
    id: 5,
    gists: [
      { id: 'g5', files: { 'resume.json': '{"basics":{"name":"Ghosty"}}' } },
    ],
  });
  const identities = new Map<string, GithubIdentity>();
  const gists = fakeGists();
  const mail: Mail[] = [];
  /** Addresses the mail provider refuses (an add here takes effect at once). */
  const refuse = new Set<string>();
  const events: Array<{ id: string; event: string; properties?: unknown }> = [];
  const config = ConfigProvider.layer(
    ConfigProvider.fromEnvRecord({
      AUTH_SECRET: 'test secret',
      SITE_URL: 'https://jsonresume.test',
    })
  );
  const stores = Layer.mergeAll(
    PgAccountStore,
    PgProfileStore,
    PgAnalyticsStore,
    Feedback.layer,
    ApiKeys.layer,
    OAuth.layer,
    ResumeVersions.layer,
    Variants.layer,
    Proposals.layer,
    // The copilot answers as the user it was given, without a model.
    Layer.succeed(
      Copilot,
      Copilot.of({
        reply: (user) =>
          Stream.make(
            { type: 'text', delta: `Hello @${user.username}` },
            { type: 'done' }
          ),
      })
    ),
    JobBoard.layer,
    Explore.layer,
    JobMatcher.layer.pipe(
      Layer.provide(embedderFrom(() => new Float32Array(3072).fill(1)))
    )
  ).pipe(Layer.provideMerge(TestDatabase));
  const careers = plainCareers.pipe(Layer.provide(stores));
  const trends = HiringTrendsService.layer.pipe(Layer.provide(stores));
  const productEvents = Layer.succeed(
    ProductEvents,
    ProductEvents.of({
      capture: (id, event, properties) =>
        Effect.sync(() => void events.push({ id, event, properties })),
    })
  );
  // Imports read by a scripted model: the first line is the name.
  const reader = fakeReader((text) => {
    const reply = emptyReply();
    const name = text.split('\n')[0] ?? null;
    return {
      ...reply,
      resume: {
        ...reply.resume,
        basics: { ...reply.resume.basics, name, email: 'not an email' },
      },
    };
  });
  const importer = testImporter(reader.layer).pipe(
    Layer.provide(Layer.merge(stores, productEvents))
  );
  const profiles = Layer.mergeAll(Usernames.layer, Profiles.layer).pipe(
    Layer.provideMerge(Layer.mergeAll(github.layer(), stores))
  );
  const services = Layer.mergeAll(Accounts.layer, Analytics.layer).pipe(
    Layer.provideMerge(
      Layer.mergeAll(
        profiles,
        RateLimiter.layer,
        gists.layer,
        productEvents,
        Layer.succeed(Mailer, keepingMailer(mail, refuse)),
        Layer.succeed(
          GithubOAuth,
          GithubOAuth.of({
            authorizeUrl: (state) =>
              `https://github.test/authorize?state=${state}`,
            identify: (code) => {
              const identity = identities.get(code);
              return identity
                ? Effect.succeed(identity)
                : Effect.die('unknown code');
            },
          })
        )
      )
    ),
    Layer.provideMerge(config)
  );
  // Webhooks over the same database; the sender only records what it'd send.
  const sent: Array<{ url: string; body: string }> = [];
  const webhooks = Webhooks.layer.pipe(
    Layer.provide(
      Layer.merge(
        Layer.succeed(
          WebhookSender,
          WebhookSender.of({
            send: (url, body) =>
              Effect.sync(() => {
                sent.push({ url, body });
                return { status: 200 };
              }),
          })
        ),
        stores
      )
    )
  );
  // "Prints" the page as text, saying on what paper; HTML with "PDF-FAIL" fails.
  const prints: Array<{ html: string; paper: string }> = [];
  const pdf = Layer.succeed(
    ResumePdf,
    ResumePdf.of({
      print: (html, paper) =>
        html.includes('PDF-FAIL')
          ? Effect.fail(new PdfFailed({ message: 'test' }))
          : Effect.sync(() => {
              prints.push({ html, paper });
              return new TextEncoder().encode(`%PDF ${paper}\n${html}`);
            }),
      snapshot: () => Effect.succeed(new Uint8Array()),
    })
  );
  const app = apiRoutes('test').pipe(
    Layer.provide(pdf),
    Layer.provide(careers),
    Layer.provide(trends),
    Layer.provide(webhooks),
    Layer.provide(importer),
    Layer.provide(services),
    Layer.provide(HttpServer.layerServices)
  );
  // One MemoMap, so `sql` below reaches the database the API uses.
  const memoMap = Layer.makeMemoMapUnsafe();
  const { handler, dispose: closeApi } = HttpRouter.toWebHandler(app, {
    disableLogger: true,
    memoMap,
  });
  const runtime = ManagedRuntime.make(stores, { memoMap });
  /** Run SQL on the test database, to seed what no endpoint makes. */
  const sql = (strings: TemplateStringsArray, ...values: Array<unknown>) =>
    runtime.runPromise(
      Effect.flatMap(SqlClient.SqlClient, (client) =>
        client(strings, ...(values as Array<string>))
      )
    );
  const dispose = async () => {
    await closeApi();
    await runtime.dispose();
  };

  const jar = new Map<string, string>();
  const fetch = async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    headers.set('cookie', [...jar].map(([k, v]) => `${k}=${v}`).join('; '));
    if (
      init.body &&
      !(init.body instanceof FormData) &&
      !headers.has('content-type')
    )
      headers.set('content-type', 'application/json');
    headers.set('user-agent', 'Mozilla/5.0 (X11; Linux x86_64) Firefox/130.0');
    const response = await handler(
      new Request(`https://jsonresume.test${path}`, { ...init, headers })
    );
    for (const line of response.headers.getSetCookie()) {
      const [pair = '', ...attributes] = line.split(';');
      const [name = '', value = ''] = pair.split('=');
      const expired = attributes.some((a) =>
        /max-age=0|expires=thu, 01 jan 1970/i.test(a.trim())
      );
      if (expired || value === '') jar.delete(name.trim());
      else jar.set(name.trim(), value);
    }
    return response;
  };
  const post = (path: string, body: unknown) =>
    fetch(path, { method: 'POST', body: JSON.stringify(body) });
  return {
    fetch,
    post,
    jar,
    mail,
    refuse,
    events,
    modelCalls: reader.calls,
    prints,
    github,
    gists: gists.state,
    identities,
    sql,
    dispose,
  };
}
