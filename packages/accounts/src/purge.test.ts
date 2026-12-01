import { userActor } from '@repo/resume-versions';
import { Effect } from 'effect';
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
        // Past both: the account with a resume goes too.
        expect(yield* store.purgeUnverified(future, future)).toBe(1);
        expect(yield* store.findById(user.id)).toBeUndefined();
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
