import { Profiles, ProfileStore, type Username } from '@repo/profiles';
import { userActor } from '@repo/resume-versions';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Accounts } from './accounts';
import { accountsStack } from './test/stack';

const grant = (
  token: string,
  scopes = ['read:user', 'user:email', 'gist']
) => ({ token, scopes });
const ghosty = (token: string, scopes?: string[]) => ({
  id: 5,
  login: 'ghosty',
  avatarUrl: null,
  email: null,
  grant: grant(token, scopes),
});

describe('saving to the gist', () => {
  it('writes the editor’s save to the gist, which stays the source', async () => {
    const { run, gists, saved } = accountsStack();
    gists.owners.set('tok', 5);
    gists.gists.set('g5', { ownerId: 5, content: '{}' });
    await run(
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        const profiles = yield* Profiles;
        yield* profiles.resume('ghosty' as Username); // the ghost, mirroring gist g5
        const result = yield* accounts.githubSignIn(ghosty('tok'));
        if (result._tag !== 'SignedIn') throw new Error('expected sign-in');
        const id = result.user.id;
        expect(yield* accounts.canWriteGist(id)).toBe(true);

        yield* accounts.saveResume(
          id,
          { basics: { name: 'Saved here' } },
          userActor
        );
        expect(JSON.parse(gists.gists.get('g5')?.content ?? '')).toEqual({
          basics: { name: 'Saved here' },
        });
        // Told, so work on the new version starts before anyone asks.
        expect(saved).toEqual([
          { userId: id, resume: { basics: { name: 'Saved here' } } },
        ]);
        const account = yield* accounts.account(id);
        expect(account?.source).toBe('gist');
        expect(account?.hasStoredResume).toBe(false);
        // The page shows it at once, without waiting for a refresh.
        expect(yield* profiles.resume('ghosty' as Username)).toMatchObject({
          resume: { basics: { name: 'Saved here' } },
        });

        // Edited on GitHub since: the editor opens on GitHub's version.
        gists.gists.set('g5', {
          ownerId: 5,
          content: '{"basics":{"name":"Edited on GitHub"}}',
        });
        expect((yield* accounts.currentResume(id)).resume).toEqual({
          basics: { name: 'Edited on GitHub' },
        });
      })
    );
  });

  it('creates a resume.json gist when they have none', async () => {
    const { run, gists } = accountsStack();
    gists.owners.set('tok', 6);
    await run(
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        const result = yield* accounts.githubSignIn({
          id: 6,
          login: 'plain',
          avatarUrl: null,
          email: null,
          grant: grant('tok'),
        });
        if (result._tag !== 'SignedIn') throw new Error('expected sign-in');
        yield* accounts.saveResume(
          result.user.id,
          { basics: { name: 'First' } },
          userActor
        );
        expect([...gists.gists.values()].map((g) => g.ownerId)).toEqual([6]);
      })
    );
  });

  it('saves here for someone with no gist who didn’t grant the permission', async () => {
    const { run, gists } = accountsStack();
    gists.owners.set('tok', 6);
    await run(
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        const profiles = yield* Profiles;
        const result = yield* accounts.githubSignIn({
          id: 6,
          login: 'plain',
          avatarUrl: null,
          email: null,
          grant: grant('tok', ['read:user']),
        });
        if (result._tag !== 'SignedIn') throw new Error('expected sign-in');
        const id = result.user.id;
        // The editor's button says Save, not "Save to gist" behind a wall.
        expect((yield* accounts.currentResume(id)).source).toBe('stored');

        yield* accounts.saveResume(
          id,
          { basics: { name: 'Started here' } },
          userActor
        );
        expect(gists.gists.size).toBe(0);
        const account = yield* accounts.account(id);
        expect(account?.source).toBe('stored');
        expect(yield* profiles.resume('plain' as Username)).toMatchObject({
          resume: { basics: { name: 'Started here' } },
        });
      })
    );
  });

  it('asks for the gist permission to save to an existing gist, and says when GitHub is down', async () => {
    const { run, gists, saved } = accountsStack();
    gists.owners.set('tok', 5);
    gists.gists.set('g5', { ownerId: 5, content: '{}' });
    await run(
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        const profiles = yield* Profiles;
        yield* profiles.resume('ghosty' as Username); // the ghost, mirroring gist g5
        const result = yield* accounts.githubSignIn(
          ghosty('tok', ['read:user'])
        );
        if (result._tag !== 'SignedIn') throw new Error('expected sign-in');
        const id = result.user.id;
        expect(yield* accounts.canWriteGist(id)).toBe(false);
        expect((yield* accounts.currentResume(id)).source).toBe('gist');
        expect(
          (yield* Effect.flip(
            accounts.saveResume(id, { basics: {} }, userActor)
          ))._tag
        ).toBe('GistPermissionNeeded');

        // Signing in again with the permission fixes it.
        yield* accounts.githubSignIn(ghosty('tok'));
        gists.down = true;
        expect(
          (yield* Effect.flip(
            accounts.saveResume(id, { basics: {} }, userActor)
          ))._tag
        ).toBe('GithubUnreachable');
        // Nothing saved, so nothing to start work on.
        expect(saved).toEqual([]);
      })
    );
  });

  it('keeps what the gist holds when the page leaves it with nothing saved here', async () => {
    const { run, gists } = accountsStack();
    gists.owners.set('tok', 5);
    gists.gists.set('g5', { ownerId: 5, content: '{}' });
    await run(
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        const profiles = yield* Profiles;
        yield* profiles.resume('ghosty' as Username); // the ghost, mirroring gist g5
        const result = yield* accounts.githubSignIn(ghosty('tok'));
        if (result._tag !== 'SignedIn') throw new Error('expected sign-in');
        const id = result.user.id;
        yield* accounts.saveResume(id, { basics: { name: 'Ada' } }, userActor);
        expect((yield* accounts.account(id))?.hasStoredResume).toBe(false);

        yield* accounts.setSource(id, 'stored');
        const account = yield* accounts.account(id);
        expect(account).toMatchObject({
          source: 'stored',
          hasStoredResume: true,
        });
        // The gist is left alone, and the page reads the copy here.
        gists.gists.set('g5', { ownerId: 5, content: '{"basics":{}}' });
        expect((yield* accounts.currentResume(id)).resume).toEqual({
          basics: { name: 'Ada' },
        });
      })
    );
  });

  it('keeps the resume, and saves here, when its owner deletes the gist', async () => {
    const { run, gists } = accountsStack();
    gists.owners.set('tok', 6);
    await run(
      Effect.gen(function* () {
        const accounts = yield* Accounts;
        const result = yield* accounts.githubSignIn({
          id: 6,
          login: 'plain',
          avatarUrl: null,
          email: null,
          grant: grant('tok'),
        });
        if (result._tag !== 'SignedIn') throw new Error('expected sign-in');
        const id = result.user.id;
        const ada = { basics: { name: 'Ada' } };
        yield* accounts.saveResume(id, ada, userActor);
        expect(gists.gists.size).toBe(1);

        // GitHub says the gist is gone: what the page does then.
        gists.gists.clear();
        yield* (yield* ProfileStore).dropMirror(result.user.username);
        expect((yield* accounts.account(id))?.source).toBe('stored');
        // The editor opens on the last version, not an empty resume.
        expect(yield* accounts.currentResume(id)).toEqual({
          resume: ada,
          source: 'stored',
        });
        // And the next save stays here: no new public gist.
        yield* accounts.saveResume(
          id,
          { basics: { name: 'Ada L.' } },
          userActor
        );
        expect(gists.gists.size).toBe(0);
        expect((yield* accounts.account(id))?.hasStoredResume).toBe(true);
      })
    );
  });
});
