import {
  Accounts,
  ApiKeys,
  GistFiles,
  OAuth,
  GithubOAuth,
  Mailer,
  RateLimiter,
  ResumeSaved,
} from '@repo/accounts';
import { PgAccountStore } from '@repo/accounts/sql';
import { Analytics } from '@repo/analytics';
import { PgAnalyticsStore } from '@repo/analytics/sql';
import { CareerGraphs, CareersLive } from '@repo/careers';
import { Explore } from '@repo/explore';
import { Feedback } from '@repo/feedback';
import { HiringTrendsService } from '@repo/hiring-trends';
import { JobBoard, JobMatcher, OpenAiJobs } from '@repo/jobs';
import { Copilot } from '@repo/pathways';
import { GithubGists, Profiles, Usernames } from '@repo/profiles';
import { Downloader, ImporterLive } from '@repo/resume-import';
import { ResumePdf } from '@repo/resume-pdf';
import { Proposals, ResumeVersions, Variants } from '@repo/resume-versions';
import { Webhooks, WebhookSender } from '@repo/webhooks';
import { PgProfileStore } from '@repo/profiles/sql';
import { Effect, Layer } from 'effect';
import type { SqlClient } from 'effect/sql';
import { ProductEvents } from '@repo/posthog';
import { AiUsageLog } from './aiUsage';

/**
 * Every service the server uses, over one database. Build it once and share
 * a MemoMap between the runtimes that use it, so there is one pool, one
 * migration run and one rate limiter.
 */
export const appServices = <E>(
  database: Layer.Layer<SqlClient.SqlClient, E>
) => {
  const stores = Layer.mergeAll(
    PgProfileStore,
    PgAccountStore,
    PgAnalyticsStore,
    ApiKeys.layer,
    OAuth.layer,
    ResumeVersions.layer,
    Variants.layer,
    Proposals.layer,
    JobBoard.layer,
    Explore.layer,
    Feedback.layer,
    JobMatcher.layer.pipe(Layer.provide(OpenAiJobs))
  ).pipe(Layer.provide(database));
  const profiles = Layer.mergeAll(Profiles.layer, Usernames.layer).pipe(
    Layer.provideMerge(Layer.mergeAll(GithubGists.layer, stores))
  );
  // The career graph: on the matcher, with OpenAI's embeddings for skills.
  const careers = CareersLive.pipe(
    Layer.provide(Layer.mergeAll(stores, OpenAiJobs, database))
  );
  // Webhooks: deliveries queued on save, sent every minute while we run.
  const webhooks = Webhooks.running.pipe(
    Layer.provide(Layer.merge(WebhookSender.layer, database))
  );
  // A saved resume starts the career graph's model work once saves settle,
  // and tells the apps the person connected.
  const prepareOnSave = Layer.effect(
    ResumeSaved,
    Effect.gen(function* () {
      const graphs = yield* CareerGraphs;
      const hooks = yield* Webhooks;
      return ResumeSaved.of({
        saved: (userId, resume) =>
          Effect.andThen(
            graphs.prepare(userId, resume, 'saved'),
            hooks.resumeUpdated(userId)
          ),
      });
    })
  ).pipe(Layer.provide(Layer.merge(careers, webhooks)));
  const accounts = Layer.mergeAll(Accounts.layer, Analytics.layer).pipe(
    Layer.provideMerge(
      Layer.mergeAll(
        profiles,
        RateLimiter.layer,
        GistFiles.layer,
        Mailer.layer,
        GithubOAuth.layer,
        prepareOnSave,
        // Accounts' own queries (privacy) use the database directly.
        database
      )
    )
  );
  // Resume imports (POST /api/import, MCP import_resume), with their events.
  const imports = Layer.merge(
    ImporterLive.pipe(
      Layer.provide(Layer.merge(database, ProductEvents.layer))
    ),
    Downloader.layer
  );
  // Hiring trends from the imported threads, with Explore's resumes.
  const trends = HiringTrendsService.layer.pipe(
    Layer.provide(Layer.merge(stores, database))
  );
  // Pathways' copilot uses every MCP tool, so everything above (get_resume
  // reads the last upload, so the importer too).
  return Layer.mergeAll(
    Copilot.layer,
    ResumePdf.layer,
    ProductEvents.layer,
    webhooks,
    AiUsageLog
  ).pipe(
    Layer.provideMerge(Layer.mergeAll(accounts, careers, trends, imports))
  );
};
