/**
 * The jsonresume.org server: Hono serves the prerendered site from
 * dist/client, resumes at /@username (rendered live, with profiles in
 * Postgres) and the Effect API at /api. Runs as jsonresume@app behind Caddy;
 * `vite build --ssr server/index.ts` bundles it.
 */
import { serve } from '@hono/node-server';
import { NodeRuntime } from '@effect/platform-node';
import { AccountJobs, apiRoutes } from '@repo/api-server';
import { PgLive } from '@repo/database';
import { createImageProxy, imageProxyPath } from '@repo/images';
import { mcpRoutes } from '@repo/mcp';
import { posthogProxy } from '@repo/posthog';
import { createSiteApp, effectWebHandler } from '@repo/server';
import { Config, Effect, Layer, Option } from 'effect';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { registryRedirect, themeFont, themeFontPath } from '@repo/resume-host';
import {
  discoveryRoutes,
  isMcpRequest,
  openPaths,
  sessionless,
} from './agents';
import { cardPath, createCardHandler } from './cards';
import { homeTestRoute } from './homeTest';
import { createTrendsCard, trendsCardRoutes } from './trendsCard';
import { pruneCaches } from './prune';
import { createExplorePage, explorePath } from './explorePage';
import {
  apiKeysRoute,
  companyPath,
  createJobPages,
  jobPath,
  jobsPath,
} from './jobPages';
import {
  createResumeHandler,
  resumePath,
  variantPath,
  type Render,
} from './resumes';
import { createTrendPages, trendRoutes } from './trendPages';
import { createSitemaps, liveSitemapPath, sitemapPath } from './sitemaps';
import { examplePreview, examplePreviewPath } from './examplePreview';
import { createTimelinePage, timelinePath } from './timelinePage';
import { appServices } from './services';

type ServerEntry = typeof import('../src/entry-server');

const distDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const clientDir = join(distDir, 'client');

/** The SSR build's renderer, with the client build's assets. */
const loadRenderer = Effect.promise(async () => {
  const entry: ServerEntry = await import(
    pathToFileURL(join(distDir, 'ssr/entry-server.js')).href
  );
  const readJson = async (file: string) =>
    JSON.parse(await readFile(join(clientDir, file), 'utf8'));
  return entry.createAppRenderer(
    entry.appManifest(
      await readJson('.vite/manifest.json'),
      await readJson(entry.LAZY_ROUTES_FILE)
    )
  );
});

/** A handler with resources, disposed when the server stops. */
const scoped = <H extends { dispose: () => Promise<unknown> }>(make: () => H) =>
  Effect.acquireRelease(Effect.sync(make), (handler) =>
    Effect.promise(() => handler.dispose())
  );

const main = Effect.gen(function* () {
  const { port, hostname, version, site, openAiChallenge, assetArchive } =
    yield* Config.all({
      port: Config.Port('PORT').pipe(Config.withDefault(3003)),
      hostname: Config.String('HOST').pipe(Config.withDefault('127.0.0.1')),
      version: Config.String('GIT_COMMIT_SHA').pipe(Config.withDefault('dev')),
      site: Config.String('SITE_URL').pipe(
        Config.withDefault('https://jsonresume.org')
      ),
      openAiChallenge: Config.option(Config.String('OPENAI_APPS_CHALLENGE')),
      // Earlier releases' /assets, for pages loaded before a deploy (deploy.sh).
      assetArchive: Config.option(Config.String('ASSET_ARCHIVE')),
    });
  const services = appServices(PgLive);
  const memoMap = Layer.makeMemoMapUnsafe();
  const api = yield* Effect.acquireRelease(
    Effect.sync(() =>
      effectWebHandler(
        Layer.mergeAll(apiRoutes(version), AccountJobs).pipe(
          Layer.provide(services)
        ),
        { memoMap }
      )
    ),
    (handler) => Effect.promise(() => handler.dispose())
  );
  const mcp = yield* Effect.acquireRelease(
    Effect.sync(() =>
      effectWebHandler(mcpRoutes(site).pipe(Layer.provide(services)), {
        memoMap,
      })
    ),
    (handler) => Effect.promise(() => handler.dispose())
  );
  // systemd's CacheDirectory on the box (see deploy/systemd).
  const cacheDir = yield* Config.String('CACHE_DIRECTORY').pipe(
    Config.withDefault(join(tmpdir(), 'jsonresume'))
  );
  const images = createImageProxy({ cacheDir: join(cacheDir, 'images') });
  const cards = yield* Effect.acquireRelease(
    Effect.sync(() =>
      createCardHandler(services, {
        cacheDir: join(cacheDir, 'cards'),
        memoMap,
      })
    ),
    (handler) => Effect.promise(() => handler.dispose())
  );
  const trendsCard = yield* scoped(() =>
    createTrendsCard(services, { cacheDir: join(cacheDir, 'cards'), memoMap })
  );
  const render = yield* loadRenderer;
  const renderer: Render = (request, context) => render(request, context);
  const resumes = yield* scoped(() =>
    createResumeHandler(renderer, services, { memoMap })
  );
  const jobs = yield* scoped(() =>
    createJobPages(renderer, services, { memoMap })
  );
  const trends = yield* scoped(() =>
    createTrendPages(renderer, services, { memoMap })
  );
  const explore = yield* scoped(() =>
    createExplorePage(renderer, services, { memoMap })
  );
  yield* Effect.forkScoped(
    pruneCaches([join(cacheDir, 'images'), join(cacheDir, 'cards')])
  );
  const timeline = yield* scoped(() =>
    createTimelinePage(renderer, services, { memoMap })
  );
  const sitemaps = yield* Effect.acquireRelease(
    Effect.sync(() => createSitemaps(site, services, { memoMap })),
    (handler) => Effect.promise(() => handler.dispose())
  );
  const app = createSiteApp({
    clientDir,
    assetArchive: Option.getOrUndefined(assetArchive),
    mount: [
      { prefix: '/api', fetch: api.handler },
      { prefix: '/mcp', fetch: mcp.handler, when: isMcpRequest },
      // PostHog, through our domain (see @repo/posthog).
      { prefix: '/ingest', fetch: posthogProxy() },
    ],
    dynamic: [
      homeTestRoute(clientDir),
      { path: resumePath, fetch: resumes.fetch },
      { path: variantPath, fetch: resumes.fetch },
      { path: themeFontPath, fetch: themeFont },
      { path: imageProxyPath, fetch: images },
      { path: cardPath, fetch: cards.fetch },
      ...trendsCardRoutes(trendsCard),
      { path: timelinePath, fetch: timeline.fetch },
      { path: examplePreviewPath, fetch: examplePreview },
      { path: jobsPath, fetch: jobs.board },
      { path: jobPath, fetch: jobs.job },
      { path: companyPath, fetch: jobs.company },
      ...trendRoutes(trends),
      { path: explorePath, fetch: explore.fetch },
      { path: sitemapPath, fetch: sitemaps.index },
      { path: liveSitemapPath, fetch: sitemaps.file },
      apiKeysRoute,
      ...discoveryRoutes(site, Option.getOrUndefined(openAiChallenge)),
    ],
    // Beacons, /api/v1 (API keys) and OAuth clients carry no session.
    protect: {
      prefix: '/api',
      exempt: ['/api/events/', '/api/v1/', '/api/job-digest/', ...sessionless],
    },
    openPaths,
    fallback: resumes.bare,
    // The registry moved here: its links redirect (see registryRedirect).
    redirectHosts: { 'registry.jsonresume.org': registryRedirect },
  });

  yield* Effect.acquireRelease(
    Effect.sync(() => serve({ fetch: app.fetch, port, hostname })),
    (server) => Effect.sync(() => server.close())
  );
  yield* Effect.logInfo(`listening on http://${hostname}:${port}`, { version });
  return yield* Effect.never;
});

NodeRuntime.runMain(main.pipe(Effect.scoped));
