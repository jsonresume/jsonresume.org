/**
 * Live routes for `pnpm dev` (see scripts/dev.ts): the API, resumes, jobs
 * and Explore, as in production, on an in-memory Postgres (PGlite) that starts
 * empty (the job board too: run the pipeline against it to fill it).
 */
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { apiRoutes } from '@repo/api-server';
import { mcpRoutes } from '@repo/mcp';
import { InMemoryDatabase } from '@repo/database/testing';
import { effectWebHandler, sameOrigin } from '@repo/server';
import { Hono } from 'hono';
import { Layer } from 'effect';
import { render } from '../src/entry-server';
import { discoveryRoutes, isMcpRequest, sessionless } from './agents';
import { createExplorePage, explorePath } from './explorePage';
import { companyPath, createJobPages, jobPath, jobsPath } from './jobPages';
import {
  createTrendPages,
  industryTrendPath,
  skillTrendPath,
  trendsPath,
} from './trendPages';
import { createResumeHandler, variantPath } from './resumes';
import { createSitemaps, liveSitemapPath, sitemapPath } from './sitemaps';
import { cardPath, createCardHandler } from './cards';
import {
  createTrendsCard,
  industryCardPath,
  skillCardPath,
  trendsCardPath,
} from './trendsCard';
import { createTimelinePage, timelinePath } from './timelinePage';
import { appServices } from './services';
import { DevSeed } from './devSeed';

// DEV_SEED_DATABASE_URL fills the empty board from another database (devSeed).
const services = Layer.merge(
  appServices(InMemoryDatabase),
  DevSeed.pipe(Layer.provide(InMemoryDatabase))
);
const memoMap = Layer.makeMemoMapUnsafe();
const api = effectWebHandler(apiRoutes('dev').pipe(Layer.provide(services)), {
  memoMap,
});
const resumes = createResumeHandler(render, services, { memoMap });
const mcp = effectWebHandler(
  mcpRoutes(process.env.SITE_URL).pipe(Layer.provide(services)),
  {
    memoMap,
  }
);
const jobs = createJobPages(render, services, { memoMap });
const trends = createTrendPages(render, services, { memoMap });
const explore = createExplorePage(render, services, { memoMap });
const timeline = createTimelinePage(render, services, { memoMap });
const cards = createCardHandler(services, {
  cacheDir: join(tmpdir(), 'jsonresume-dev-cards'),
  memoMap,
});
const trendsCard = createTrendsCard(services, {
  cacheDir: join(tmpdir(), 'jsonresume-dev-cards'),
  memoMap,
});
const sitemaps = createSitemaps(process.env.SITE_URL ?? '', services, {
  memoMap,
});

// Paths these routes don't answer fall through, marked, to Vite's renderer.
const PASS = 'x-dev-pass';
const app = new Hono();
app.notFound((c) => c.body(null, 404, { [PASS]: '1' }));
app.use(
  '*',
  sameOrigin('/api', [
    '/api/events/',
    '/api/v1/',
    '/api/job-digest/',
    ...sessionless,
  ])
);
app.all('/api/*', (c) => api.handler(c.req.raw));
app.all('/mcp', (c, next) =>
  isMcpRequest(c.req.raw) ? mcp.handler(c.req.raw) : next()
);
for (const route of discoveryRoutes(process.env.SITE_URL ?? '')) {
  app.get(route.path, () => route.fetch());
}
app.get(
  '/:handle{@[^/]+}',
  async (c, next) => (await resumes.fetch(c.req.raw)) ?? next()
);
app.get(
  variantPath,
  async (c, next) => (await resumes.fetch(c.req.raw)) ?? next()
);
app.get(trendsCardPath, () => trendsCard.overview());
app.get(skillCardPath, (c) => trendsCard.skill(c.req.raw));
app.get(industryCardPath, (c) => trendsCard.industry(c.req.raw));
app.get(cardPath, (c) => cards.fetch(c.req.raw));
app.get(
  timelinePath,
  async (c, next) => (await timeline.fetch(c.req.raw)) ?? next()
);
app.get(jobsPath, (c) => jobs.board(c.req.raw));
app.get(jobPath, (c) => jobs.job(c.req.raw));
app.get(companyPath, (c) => jobs.company(c.req.raw));
app.get(trendsPath, (c) => trends.overview(c.req.raw));
app.get(skillTrendPath, (c) => trends.skill(c.req.raw));
app.get(industryTrendPath, (c) => trends.industry(c.req.raw));
app.get(explorePath, (c) => explore.fetch(c.req.raw));
app.get(sitemapPath, () => sitemaps.index());
app.get(
  liveSitemapPath,
  async (c, next) => (await sitemaps.file(c.req.raw)) ?? next()
);

/** A response for API, resume and job paths; undefined lets Vite render the page. */
export const handle = async (request: Request) => {
  const response = await app.fetch(request);
  return response.headers.has(PASS) ? undefined : response;
};
