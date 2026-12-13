import { ApiKeys, OAuth } from '@repo/accounts';
import { allows } from '@repo/api';
import { tracker } from '@repo/posthog';
import { Clock, Effect, Layer } from 'effect';
import { McpProtocol, McpServer } from 'effect/ai';
import { HttpRouter, HttpServerRequest, HttpServerResponse } from 'effect/http';
import { AccountHandlers, AccountToolkit } from './accountTools';
import { AppHandlers, AppToolkit } from './appTools';
import { TreeHandlers, TreeToolkit } from './treeTools';
import { McpActor, McpCaller } from './context';
import { ExploreHandlers, ExploreToolkit } from './exploreTools';
import { TrendHandlers, TrendToolkit } from './trendTools';
import { MonthHandlers, MonthToolkit } from './monthTools';
import { ExampleHandlers, ExampleToolkit } from './exampleTools';
import { ExportHandlers, ExportToolkit } from './exportTools';
import { CommunityHandlers, CommunityToolkit } from './communityTools';
import { FeedbackHandlers, FeedbackToolkit } from './feedbackTools';
import { DirectoryHandlers, DirectoryToolkit } from './directoryTools';
import { ImportHandlers, ImportToolkit } from './importTools';
import { WebhookHandlers, WebhookToolkit } from './webhookTools';
import { ProposalHandlers, ProposalToolkit } from './proposalTools';
import { VariantHandlers, VariantToolkit } from './variantTools';
import { DecisionHandlers, DecisionToolkit } from './decisionTools';
import { PrivacyHandlers, PrivacyToolkit } from './privacyTools';
import { EmailHandlers, EmailToolkit } from './emailTools';
import { JobHandlers, JobToolkit } from './jobTools';
import { CompanyHandlers, CompanyToolkit } from './companyTools';
import { Prompts } from './prompts';
import { ResumeHandlers, ResumeToolkit } from './resumeTools';
import { VersionHandlers, VersionToolkit } from './versionTools';
import { reportToolCall, reportUsage, type Caller } from './usage';

const SITE = 'https://jsonresume.org';

const instructions = `jsonresume.org: the user's JSON Resume (resume.json) and everything around it.
Read the resume with get_resume before changing it; save whole resumes with save_resume or one section with update_resume_section. Their page is jsonresume.org/@username; themes change how it looks. Jobs are Hacker News "Who is hiring?" posts: match_jobs ranks them against the resume, mark_job records what the user thinks. Ask before renaming the account.`;

const unauthorized = (site: string, message: string, rejected: boolean) =>
  HttpServerResponse.jsonUnsafe(
    { error: 'unauthorized', error_description: message },
    {
      status: 401,
      headers: {
        // Where clients learn how to get a token (RFC 9728), and, when one
        // was sent, that it no longer works (RFC 6750 §3.1): the cue for a
        // client to refresh or sign in again rather than retry.
        'www-authenticate': `Bearer ${
          rejected ? 'error="invalid_token", ' : ''
        }resource_metadata="${site}/.well-known/oauth-protected-resource"`,
      },
    }
  );

/**
 * Every request needs a Bearer token: an API key (jr_…) or, from OAuth, an
 * access token. Tools see the user as McpCaller.
 */
const authentication = (site: string) =>
  HttpRouter.middleware(
    Effect.gen(function* () {
      const keys = yield* ApiKeys;
      const oauth = yield* OAuth;
      const track = yield* tracker;
      return (httpEffect) =>
        Effect.gen(function* () {
          const request = yield* HttpServerRequest.HttpServerRequest;
          const token = /^Bearer\s+(\S+)$/i.exec(
            request.headers.authorization ?? ''
          )?.[1];
          if (!token) {
            return unauthorized(
              site,
              'Sign in to connect to jsonresume.org',
              false
            );
          }
          // OAuth apps granted only some scopes (an HR tool reading the
          // resume) can't use the tools: those need the mcp scope.
          const found = token.startsWith('jr_')
            ? yield* keys.identify(token).pipe(
                Effect.map(
                  (k) =>
                    k && {
                      user: k.user,
                      id: k.key.id,
                      name: k.key.name,
                      caller: { via: 'api_key', app: null } satisfies Caller,
                    }
                )
              )
            : yield* oauth.authenticate(token).pipe(
                Effect.map(
                  (grant) =>
                    grant &&
                    allows(grant.scope, 'mcp') && {
                      user: grant.user,
                      id: grant.clientId,
                      name: grant.clientName,
                      caller: {
                        via: 'oauth',
                        app: grant.clientName,
                      } satisfies Caller,
                    }
                )
              );
          if (!found)
            return unauthorized(
              site,
              'That token is not valid (any more)',
              true
            );
          const { user, id, name, caller } = found;
          const tool = yield* reportUsage(track, user.id, caller);
          const started = yield* Clock.currentTimeMillis;
          const response = yield* Effect.provideService(
            httpEffect,
            McpCaller,
            user
          ).pipe(
            Effect.provideService(McpActor, { kind: 'assistant', id, name })
          );
          if (tool !== undefined) {
            const ms = (yield* Clock.currentTimeMillis) - started;
            yield* reportToolCall(track, user.id, caller, {
              tool,
              ms,
              response,
            });
          }
          return response;
        });
    })
  );

/**
 * The MCP server at /mcp (Streamable HTTP, every current protocol
 * revision): the tools, the prompts, and the authentication in front.
 * Needs Accounts, ApiKeys, OAuth, AnalyticsStore, Explore, JobBoard,
 * JobMatcher, RateLimiter, Importer, Downloader, ResumeVersions,
 * HiringTrendsService and Feedback.
 */
export const mcpRoutes = (site: string = SITE) =>
  Layer.mergeAll(
    McpServer.toolkit(ResumeToolkit).pipe(Layer.provide(ResumeHandlers)),
    McpServer.toolkit(ExportToolkit).pipe(Layer.provide(ExportHandlers)),
    McpServer.toolkit(ImportToolkit).pipe(Layer.provide(ImportHandlers)),
    McpServer.toolkit(AccountToolkit).pipe(Layer.provide(AccountHandlers)),
    McpServer.toolkit(PrivacyToolkit).pipe(Layer.provide(PrivacyHandlers)),
    McpServer.toolkit(EmailToolkit).pipe(Layer.provide(EmailHandlers)),
    McpServer.toolkit(ExploreToolkit).pipe(Layer.provide(ExploreHandlers)),
    McpServer.toolkit(JobToolkit).pipe(Layer.provide(JobHandlers)),
    McpServer.toolkit(TrendToolkit).pipe(Layer.provide(TrendHandlers)),
    McpServer.toolkit(MonthToolkit).pipe(Layer.provide(MonthHandlers)),
    McpServer.toolkit(ExampleToolkit).pipe(Layer.provide(ExampleHandlers)),
    McpServer.toolkit(CompanyToolkit).pipe(Layer.provide(CompanyHandlers)),
    McpServer.toolkit(AppToolkit).pipe(Layer.provide(AppHandlers)),
    McpServer.toolkit(DirectoryToolkit).pipe(Layer.provide(DirectoryHandlers)),
    McpServer.toolkit(WebhookToolkit).pipe(Layer.provide(WebhookHandlers)),
    McpServer.toolkit(TreeToolkit).pipe(Layer.provide(TreeHandlers)),
    McpServer.toolkit(VersionToolkit).pipe(Layer.provide(VersionHandlers)),
    McpServer.toolkit(VariantToolkit).pipe(Layer.provide(VariantHandlers)),
    McpServer.toolkit(DecisionToolkit).pipe(Layer.provide(DecisionHandlers)),
    McpServer.toolkit(ProposalToolkit).pipe(Layer.provide(ProposalHandlers)),
    McpServer.toolkit(CommunityToolkit).pipe(Layer.provide(CommunityHandlers)),
    McpServer.toolkit(FeedbackToolkit).pipe(Layer.provide(FeedbackHandlers)),
    Prompts
  ).pipe(
    Layer.provideMerge(
      // Route middleware, on /mcp only: the router is shared with the API.
      McpServer.layerHttp({
        name: 'jsonresume',
        version: '1.0.0',
        description: 'Your JSON Resume: resume, themes, readers and jobs',
        websiteUrl: `${site}/mcp`,
        instructions,
        path: '/mcp',
        // The tools and prompts only change with a deploy, which restarts
        // the server and every stream with it: there is nothing to listen
        // for. Claude opened subscriptions/listen every few minutes and
        // dropped it at once (about 600 a day).
        allowSubscriptions: false,
        // Keep PROTOCOL_VERSIONS (serverCard.ts) in step: a test checks.
        protocols: [
          McpProtocol.v2026_07_28,
          McpProtocol.v2025_11_25,
          McpProtocol.v2025_06_18,
          McpProtocol.v2025_03_26,
        ],
      }).pipe(Layer.provide(authentication(site).layer))
    )
  );
