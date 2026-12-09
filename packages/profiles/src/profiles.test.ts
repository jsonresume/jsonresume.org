import { describe, expect, it } from 'vitest';
import { Duration, Effect, Layer } from 'effect';
import { TestClock } from 'effect/testing';
import { GHOST_STALE, Profiles } from './profiles';
import { memoryStore, ProfileStore, type Profile } from './store';
import { fakeGithub } from './test/fakeGithub';
import type { Username } from './username';

const foo = 'foo' as Username;
const resume = { basics: { name: 'Foo' } };

const setup = (token?: string, seed: Array<Profile> = []) => {
  const github = fakeGithub();
  github.state.users.set('foo', {
    id: 7,
    gists: [
      { id: 'g1', files: { 'notes.md': '# hi' } },
      {
        id: 'g2',
        updated: Date.UTC(2025, 4, 1),
        files: {
          'resume.json': JSON.stringify(resume),
          'other.json': '{"x":1}',
        },
      },
    ],
  });
  const layer = Profiles.layer.pipe(
    Layer.provideMerge(
      Layer.mergeAll(
        github.layer(token),
        Layer.succeed(
          ProfileStore,
          memoryStore(new Map(seed.map((p) => [p.username, p])))
        )
      )
    )
  );
  return { github, layer };
};

/** Run with the layer and a test clock, so tests move time by hand. */
const run =
  <ROut>(layer: Layer.Layer<ROut>) =>
  <A, E>(effect: Effect.Effect<A, E, ROut>) =>
    Effect.runPromise(
      effect.pipe(Effect.provide(Layer.merge(layer, TestClock.layer())))
    );

/** Lets the background refresh run. */
const settle = Effect.repeat(Effect.yieldNow, { times: 20 });

describe('Profiles.resume', () => {
  it('creates a ghost from the resume.json gist', () => {
    const { github, layer } = setup();
    return Effect.gen(function* () {
      const result = yield* (yield* Profiles).resume(foo);
      expect(result).toEqual({
        username: 'foo',
        resume,
        _tag: 'Resume',
        source: 'ghost',
        stale: false,
      });
      const ghost = yield* (yield* ProfileStore).find('foo');
      // GitHub's updated_at, for Explore to date it by.
      expect(ghost).toMatchObject({
        githubId: 7,
        gistId: 'g2',
        resume,
        updatedAt: new Date(Date.UTC(2025, 4, 1)),
      });
      expect(github.state.requests.map((r) => r.path)).toEqual([
        '/users/foo/gists',
        '/gists/g2',
      ]);
    }).pipe(run(layer));
  });

  it('serves the ghost for a minute, then refreshes it after serving the copy', () => {
    const { github, layer } = setup();
    const edited = { basics: { name: 'Foo, edited' } };
    return Effect.gen(function* () {
      const profiles = yield* Profiles;
      yield* profiles.resume(foo);
      yield* profiles.resume(foo);
      expect(github.state.requests).toHaveLength(2);
      github.state.users.set('foo', {
        id: 7,
        gists: [{ id: 'g2', files: { 'resume.json': JSON.stringify(edited) } }],
      });
      yield* TestClock.adjust(Duration.seconds(61));
      // Served at once from the copy; GitHub is asked in the background.
      expect(yield* profiles.resume(foo)).toMatchObject({ resume });
      yield* settle;
      expect(github.state.requests.at(-1)?.path).toBe('/gists/g2');
      expect(github.state.requests).toHaveLength(3);
      expect(yield* profiles.resume(foo)).toMatchObject({ resume: edited });
    }).pipe(run(layer));
  });

  it('waits for GitHub when the copy is over a week old', () => {
    const { github, layer } = setup();
    return Effect.gen(function* () {
      const profiles = yield* Profiles;
      yield* profiles.resume(foo);
      yield* TestClock.adjust(GHOST_STALE);
      yield* profiles.resume(foo);
      expect(github.state.requests).toHaveLength(3);
    }).pipe(run(layer));
  });

  it('serves the last copy, marked stale, when GitHub is down', () => {
    const { github, layer } = setup();
    return Effect.gen(function* () {
      const profiles = yield* Profiles;
      yield* profiles.resume(foo);
      yield* TestClock.adjust(GHOST_STALE);
      github.state.status = 503;
      expect(yield* profiles.resume(foo)).toMatchObject({
        resume,
        stale: true,
      });
    }).pipe(run(layer));
  });

  it('fails with GithubUnavailable when there is no copy', () => {
    const { github, layer } = setup();
    github.state.status = 403;
    return Effect.gen(function* () {
      const error = yield* Effect.flip((yield* Profiles).resume(foo));
      expect(error).toMatchObject({ _tag: 'GithubUnavailable', status: 403 });
    }).pipe(run(layer));
  });

  it('removes the ghost when the gist is gone', () => {
    const { github, layer } = setup();
    return Effect.gen(function* () {
      const profiles = yield* Profiles;
      yield* profiles.resume(foo);
      github.state.users.set('foo', { id: 7, gists: [] });
      yield* TestClock.adjust(Duration.minutes(5));
      // This visit gets the copy; the refresh behind it finds no gist.
      yield* profiles.resume(foo);
      yield* settle;
      const error = yield* Effect.flip(profiles.resume(foo));
      expect(error).toMatchObject({
        _tag: 'ProfileNotFound',
        reason: 'no-gist',
      });
      expect(yield* (yield* ProfileStore).find('foo')).toBeUndefined();
    }).pipe(run(layer));
  });

  it('takes the page down when the gist is made secret', () => {
    const { github, layer } = setup();
    return Effect.gen(function* () {
      const profiles = yield* Profiles;
      yield* profiles.resume(foo);
      const gists = github.state.users.get('foo')?.gists ?? [];
      github.state.users.set('foo', {
        id: 7,
        gists: gists.map((g) => ({ ...g, secret: true })),
      });
      yield* TestClock.adjust(Duration.minutes(5));
      yield* profiles.resume(foo);
      yield* settle;
      const error = yield* Effect.flip(profiles.resume(foo));
      expect(error).toMatchObject({
        _tag: 'ProfileNotFound',
        reason: 'no-gist',
      });
      expect(yield* (yield* ProfileStore).find('foo')).toBeUndefined();
    }).pipe(run(layer));
  });

  it('tells a missing user from a missing gist', () => {
    const { layer } = setup();
    return Effect.gen(function* () {
      const error = yield* Effect.flip(
        (yield* Profiles).resume('nobody' as Username)
      );
      expect(error).toMatchObject({
        _tag: 'ProfileNotFound',
        reason: 'no-user',
      });
    }).pipe(run(layer));
  });

  it('reads other gist files live, without keeping them', () => {
    const { layer } = setup();
    return Effect.gen(function* () {
      const result = yield* (yield* Profiles).resume(foo, {
        file: 'other.json',
      });
      expect(result).toMatchObject({ resume: { x: 1 }, source: 'gist' });
      expect(yield* (yield* ProfileStore).find('foo')).toBeUndefined();
    }).pipe(run(layer));
  });

  it('reports a gist that is not JSON', () => {
    const { github, layer } = setup();
    github.state.users.set('foo', {
      id: 7,
      gists: [{ id: 'g3', files: { 'resume.json': '{nope' } }],
    });
    return Effect.gen(function* () {
      const error = yield* Effect.flip((yield* Profiles).resume(foo));
      expect(error).toMatchObject({
        _tag: 'ResumeNotJson',
        message: expect.stringContaining('position 1'),
      });
    }).pipe(run(layer));
  });

  it('shows a gist whose only slip is a trailing comma', () => {
    const { github, layer } = setup();
    github.state.users.set('foo', {
      id: 7,
      gists: [
        { id: 'g4', files: { 'resume.json': '{"basics":{"name":"F",},}' } },
      ],
    });
    return Effect.gen(function* () {
      const result = yield* (yield* Profiles).resume(foo);
      expect(result).toMatchObject({ resume: { basics: { name: 'F' } } });
    }).pipe(run(layer));
  });

  it('falls back to the OAuth app when the token is revoked', () => {
    const { github, layer } = setup('old-token');
    github.state.revoked.add('old-token');
    return Effect.gen(function* () {
      yield* (yield* Profiles).resume(foo);
      expect(
        github.state.requests.slice(0, 2).map((r) => r.auth?.split(' ')[0])
      ).toEqual(['Bearer', 'Basic']);
    }).pipe(run(layer));
  });

  const account = (
    over: Partial<Extract<Profile, { kind: 'account' }>> = {}
  ): Profile => ({
    kind: 'account',
    username: 'mine',
    userId: 'u1',
    verified: true,
    githubLogin: 'foo',
    source: 'gist',
    mirror: undefined,
    stored: undefined,
    ...over,
  });

  it('serves an account from its linked GitHub login, keeping the copy on it', () => {
    const { layer } = setup(undefined, [account()]);
    return Effect.gen(function* () {
      const result = yield* (yield* Profiles).resume('mine' as Username);
      expect(result).toMatchObject({
        _tag: 'Resume',
        source: 'account',
        resume,
      });
      const stored = yield* (yield* ProfileStore).find('mine');
      expect(stored?.kind === 'account' && stored.mirror?.gistId).toBe('g2');
    }).pipe(run(layer));
  });

  it('takes an account’s page down when its gist is made secret', () => {
    const { github, layer } = setup(undefined, [account()]);
    const mine = 'mine' as Username;
    return Effect.gen(function* () {
      const profiles = yield* Profiles;
      yield* profiles.resume(mine);
      const gists = github.state.users.get('foo')?.gists ?? [];
      github.state.users.set('foo', {
        id: 7,
        gists: gists.map((g) => ({ ...g, secret: true })),
      });
      yield* TestClock.adjust(Duration.minutes(5));
      yield* profiles.resume(mine);
      yield* settle;
      const error = yield* Effect.flip(profiles.resume(mine));
      // An account, so its page says so, rather than how to make a gist.
      expect(error).toMatchObject({
        _tag: 'ProfileNotFound',
        reason: 'unpublished',
      });
      const kept = yield* (yield* ProfileStore).find('mine');
      // Saves stay here from now on: no new public gist on the next save.
      expect(kept).toMatchObject({
        kind: 'account',
        mirror: undefined,
        source: 'stored',
      });
    }).pipe(run(layer));
  });

  it('takes an account’s page down when its owner deletes the gist, and keeps saves here', () => {
    const { github, layer } = setup(undefined, [account()]);
    const mine = 'mine' as Username;
    return Effect.gen(function* () {
      const profiles = yield* Profiles;
      yield* profiles.resume(mine);
      github.state.users.set('foo', { id: 7, gists: [] });
      yield* TestClock.adjust(Duration.minutes(5));
      yield* profiles.resume(mine);
      yield* settle;
      expect(yield* Effect.flip(profiles.resume(mine))).toMatchObject({
        reason: 'unpublished',
      });
      expect(yield* (yield* ProfileStore).find('mine')).toMatchObject({
        mirror: undefined,
        source: 'stored',
      });
    }).pipe(run(layer));
  });

  it('serves an account’s stored copy when it chose one', () => {
    const { github, layer } = setup(undefined, [
      account({ source: 'stored', stored: { basics: { name: 'Saved' } } }),
    ]);
    return Effect.gen(function* () {
      const result = yield* (yield* Profiles).resume('mine' as Username);
      expect(result).toMatchObject({ resume: { basics: { name: 'Saved' } } });
      expect(github.state.requests).toHaveLength(0);
    }).pipe(run(layer));
  });

  it('keeps unverified or empty accounts unpublished', () => {
    const { layer } = setup(undefined, [
      account({ verified: false }),
      account({ username: 'empty', source: 'stored' }),
    ]);
    return Effect.gen(function* () {
      const profiles = yield* Profiles;
      for (const name of ['mine', 'empty']) {
        const error = yield* Effect.flip(profiles.resume(name as Username));
        expect(error).toMatchObject({
          _tag: 'ProfileNotFound',
          reason: 'unpublished',
        });
      }
    }).pipe(run(layer));
  });

  it('shows its owner an unverified account’s page, but not an empty one', () => {
    const { layer } = setup(undefined, [
      account({
        verified: false,
        source: 'stored',
        stored: { basics: { name: 'Saved' } },
      }),
      account({ username: 'empty', source: 'stored' }),
    ]);
    return Effect.gen(function* () {
      const profiles = yield* Profiles;
      const mine = 'mine' as Username;
      expect(yield* profiles.resume(mine, { owner: true })).toMatchObject({
        resume: { basics: { name: 'Saved' } },
      });
      expect(
        yield* Effect.flip(profiles.resume(mine, { owner: false }))
      ).toMatchObject({ reason: 'unpublished' });
      const empty = 'empty' as Username;
      expect(
        yield* Effect.flip(profiles.resume(empty, { owner: true }))
      ).toMatchObject({ reason: 'unpublished' });
    }).pipe(run(layer));
  });

  it('redirects an alias to its account', () => {
    const { layer } = setup(undefined, [
      { kind: 'alias', username: 'foo', target: 'mine' },
    ]);
    return Effect.gen(function* () {
      expect(yield* (yield* Profiles).resume(foo)).toEqual({
        _tag: 'Moved',
        username: 'mine',
      });
    }).pipe(run(layer));
  });
});
