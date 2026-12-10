import { Effect } from 'effect';
import { SqlClient } from 'effect/sql';
import { expect, it } from 'vitest';
import { TestDatabase } from './testing';

it('applies every migration to an empty database', async () => {
  const tables = await Effect.runPromise(
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      return yield* sql<{ table_name: string }>`
        SELECT table_name FROM information_schema.tables
        WHERE table_schema = 'app' ORDER BY table_name`;
    }).pipe(Effect.provide(TestDatabase))
  );
  expect(tables.map((t) => t.table_name)).toEqual([
    'account_emails',
    'api_keys',
    'career_moves',
    'change_proposals',
    'email_tokens',
    'embeddings',
    'feedback',
    'hiring_mentions',
    'hn_threads',
    'imports',
    'job_decisions',
    'job_digests',
    'job_facts',
    'job_fits',
    'job_mark_events',
    'job_marks',
    'job_preference_changes',
    'job_preferences',
    'job_requirements',
    'job_roles',
    'job_runs',
    'jobs',
    'oauth_clients',
    'oauth_codes',
    'oauth_tokens',
    'pathway_plans',
    'plan_steps',
    'profiles',
    'resume_evidence',
    'resume_insights',
    'resume_variants',
    'resume_versions',
    'resume_views',
    'role_archetypes',
    'seeker_posts',
    'sessions',
    'skill_aliases',
    'skills',
    'title_families',
    'tree_snapshots',
    'users',
    'webhook_deliveries',
    'webhook_subscriptions',
  ]);
});
