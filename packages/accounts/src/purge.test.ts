import { userActor } from '@repo/resume-versions';
import { Effect } from 'effect';
import { SqlClient } from 'effect/sql';
import { describe, expect, it } from 'vitest';
import { Accounts } from './accounts';
import { AccountStore } from './store';
import { accountsStack } from './test/stack';

const DAY = 86_400_000;
const signUp = (name: string) => ({
  email: `${name}@example.com`,
  password: 'correct horse battery',
  username: name,
});

describe('purgeUnverified', () => {
  it('holds an unverified account with a saved resume longer', async () => {
    const { run } = accountsStack();
    await run(
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        const store = yield* AccountStore;
        yield* accounts.signUp(signUp('empty'));
        const { user } = yield* accounts.signUp(signUp('saved'));
        yield* accounts.saveResume(
          user.id,
          { basics: { name: 'Saved' } },
          userActor
        );
        const now = Date.now();
        const past = new Date(now - DAY);
        const future = new Date(now + DAY);
        // Past the short hold, inside the long one: only the empty account goes.
        expect(yield* store.purgeUnverified(future, past)).toBe(1);
        expect(yield* store.findById(user.id)).toBeDefined();
        const sql = yield* SqlClient.SqlClient;
        yield* sql`INSERT INTO app.resume_views (id, username, kind, visitor)
          VALUES ('00000000-0000-4000-8000-000000000003', 'saved', 'page', 'v')`;
        yield* sql`INSERT INTO app.imports (user_id, kind, file_hash, ms, fields, version, result)
          VALUES (${user.id}, 'pdf', 'h', 1, 1, 'v', '{"basics":{}}'::jsonb)`;
        // Past both: the account with a resume goes too, with its views and
        // the resume read from its upload.
        expect(yield* store.purgeUnverified(future, future)).toBe(1);
        expect(yield* store.findById(user.id)).toBeUndefined();
        const left = yield* sql<{ n: number }>`SELECT
          (SELECT count(*) FROM app.resume_views)::int
          + (SELECT count(*) FROM app.imports WHERE result IS NOT NULL)::int AS n`;
        expect(left[0]?.n).toBe(0);
      })
    );
  });

  it('never purges inside the short hold', async () => {
    const { run } = accountsStack();
    await run(
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        const store = yield* AccountStore;
        yield* accounts.signUp(signUp('fresh'));
        const past = new Date(Date.now() - DAY);
        expect(yield* store.purgeUnverified(past, past)).toBe(0);
      })
    );
  });
});
