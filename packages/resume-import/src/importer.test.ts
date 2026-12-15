import { ImportFailed } from '@repo/api';
import { TestDatabase } from '@repo/database/testing';
import { ProductEvents } from '@repo/posthog';
import { Effect, Exit, Layer } from 'effect';
import { SqlClient } from 'effect/sql';
import { describe, expect, it } from 'vitest';
import { Importer, type ImportInput } from './importer';
import { ResumeReader } from './reader';
import type { ModelReply } from './shape';
import {
  linkedInExport,
  RESUME_LINES,
  textPdf,
  wordDocx,
} from './test/fixtures';
import { emptyReply, fakeReader, testImporter } from './testing';

/** What the fake model "reads" from any resume text. */
const adaReply = (text: string): ModelReply => {
  const { resume } = emptyReply();
  return {
    resume: {
      ...resume,
      basics: {
        ...resume.basics,
        name: text.includes('Ada') ? 'Ada Lovelace' : null,
        email: 'ada@example.com',
        location: { ...resume.basics.location, city: 'London' },
      },
      work: [
        {
          name: 'Analytical Engines Ltd',
          position: 'Programmer',
          location: null,
          url: null,
          startDate: 'Jan 1842',
          endDate: 'Present',
          summary: null,
          highlights: ['Computed Bernoulli numbers on the engine'],
        },
      ],
    },
    unsure: [{ path: '/basics/location/city', confidence: 'low' }],
  };
};

/** An Importer over a fresh database and a scripted model, with events kept. */
const setup = (reader = fakeReader(adaReply)) => {
  const events: Array<{ id: string; event: string; properties?: unknown }> = [];
  const capture = Layer.succeed(
    ProductEvents,
    ProductEvents.of({
      capture: (id, event, properties) =>
        Effect.sync(() => void events.push({ id, event, properties })),
    })
  );
  const layer = testImporter(reader.layer).pipe(
    Layer.provide(capture),
    Layer.provideMerge(TestDatabase)
  );
  const run = <A, E>(
    effect: Effect.Effect<A, E, Importer | SqlClient.SqlClient>
  ) => Effect.runPromise(Effect.provide(effect, layer));
  const importing = (input: ImportInput, userId?: string) =>
    Effect.gen(function* () {
      return yield* (yield* Importer).run(input, userId);
    });
  return { run, importing, events, calls: reader.calls, layer };
};

const file = (bytes: Uint8Array) =>
  ({ _tag: 'File', upload: { bytes } } as const);

describe('Importer', () => {
  it('reads a PDF with the model, repairs it, scores each field, and caches it', async () => {
    const { run, importing, events, calls } = setup();
    const pdf = textPdf(RESUME_LINES);
    const [first, again, rows] = await run(
      Effect.gen(function* () {
        const first = yield* importing(file(pdf));
        const again = yield* importing(file(pdf));
        const sql = yield* SqlClient.SqlClient;
        const rows = yield* sql`
          SELECT user_id, kind, file_hash, fields, model, cached,
                 result IS NOT NULL AS kept
          FROM app.imports ORDER BY created_at, cached`;
        return [first, again, rows] as const;
      })
    );
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('Computed Bernoulli numbers');
    expect(first.kind).toBe('pdf');
    expect(first.cached).toBe(false);
    expect(first.resume).toEqual({
      basics: {
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        location: { city: 'London' },
      },
      work: [
        {
          name: 'Analytical Engines Ltd',
          position: 'Programmer',
          startDate: '1842-01',
          highlights: ['Computed Bernoulli numbers on the engine'],
        },
      ],
    });
    expect(first.confidence).toEqual({
      '/basics/name': 'high',
      '/basics/email': 'high',
      '/basics/location/city': 'low',
      '/work/0/name': 'high',
      '/work/0/position': 'high',
      '/work/0/startDate': 'medium',
      '/work/0/highlights/0': 'high',
    });
    expect(first.fields).toBe(7);
    expect(first.warnings).toEqual([
      'Left out work › 0 › endDate: Use a date like 2024-06-30, 2024-06 or 2024.',
    ]);
    expect(again).toMatchObject({ cached: true, resume: first.resume });
    // Only the hash, counts and the parsed result: never the file or its text.
    expect(rows).toEqual([
      expect.objectContaining({
        user_id: null,
        kind: 'pdf',
        fields: 7,
        model: 'fake-model',
        cached: false,
        kept: true,
      }),
      expect.objectContaining({ cached: true, kept: false, model: null }),
    ]);
    expect(String(rows[0]?.['file_hash'])).toMatch(/^[0-9a-f]{64}$/);
    expect(events.map((e) => e.event)).toEqual([
      'import_started',
      'import_finished',
      'import_started',
      'import_finished',
    ]);
    expect(events[1]).toMatchObject({
      id: expect.stringMatching(/^import-/),
      properties: {
        kind: 'pdf',
        fields_found: 7,
        cached: false,
        ok: true,
        $process_person_profile: false,
      },
    });
    expect(events[0]?.id).toBe(events[1]?.id);
  });

  it('forgets a parsed resume after KEEP_DAYS, keeping its stats row', async () => {
    const { run, importing, calls } = setup();
    const pdf = textPdf(RESUME_LINES);
    const rows = await run(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* importing(file(pdf));
        yield* sql`UPDATE app.imports SET created_at = now() - interval '31 days'`;
        // Too old for the cache: read again, and the old result is dropped.
        yield* importing(file(pdf));
        return yield* sql`
          SELECT result IS NOT NULL AS kept FROM app.imports ORDER BY created_at`;
      })
    );
    expect(calls).toHaveLength(2);
    expect(rows).toEqual([{ kept: false }, { kept: true }]);
  });

  it('forgets what a deleted account imported, keeping the stats', async () => {
    const { run, importing } = setup();
    const rows = await run(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const [user] = yield* sql<{ id: string }>`
          INSERT INTO app.users (email) VALUES ('ada@example.com') RETURNING id`;
        yield* importing(file(textPdf(RESUME_LINES)), user?.id);
        yield* sql`DELETE FROM app.users`;
        return yield* sql`
          SELECT user_id, result IS NOT NULL AS kept FROM app.imports`;
      })
    );
    expect(rows).toEqual([{ user_id: null, kept: false }]);
  });

  it('reads Word documents and pasted text, under the user’s id when signed in', async () => {
    const { run, importing, events } = setup();
    const docx = Effect.promise(() => wordDocx(RESUME_LINES));
    const id = '00000000-0000-4000-8000-000000000001';
    const [word, owner] = await run(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* sql`INSERT INTO app.users (id, email) VALUES (${id}, 'ada@example.com')`;
        const word = yield* importing(file(yield* docx), id);
        const [row] = yield* sql`SELECT user_id FROM app.imports`;
        return [word, row?.['user_id']] as const;
      })
    );
    expect(word).toMatchObject({ kind: 'docx', fields: 7 });
    expect(owner).toBe(id);
    expect(events[0]).toMatchObject({
      id,
      properties: { kind: 'docx' },
    });
    const pasted = await run(
      importing({ _tag: 'Text', text: RESUME_LINES.join('\n') })
    );
    expect(pasted).toMatchObject({ kind: 'text', cached: false });
  });

  it('maps a LinkedIn export without the model', async () => {
    const { run, importing, calls } = setup();
    const result = await run(importing(file(linkedInExport())));
    expect(calls).toHaveLength(0);
    expect(result.kind).toBe('linkedin');
    expect(result.resume['work']).toHaveLength(2);
    expect(result.confidence['/basics/name']).toBe('high');
    expect(result.confidence['/basics/location/city']).toBe('medium');
  });

  it('reads a scanned PDF or a photo by showing the model the file', async () => {
    const reader = fakeReader(adaReply);
    const { importing, layer } = setup(reader);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 1, 2]);
    const [scan, photo] = await Effect.runPromise(
      Effect.provide(
        Effect.all([importing(file(textPdf([]))), importing(file(png))]),
        layer
      )
    );
    expect(scan).toMatchObject({ kind: 'pdf', cached: false });
    expect(photo).toMatchObject({ kind: 'image', cached: false });
    expect(scan?.resume).toMatchObject({
      basics: { email: 'ada@example.com' },
    });
    expect(reader.calls.map((c) => c.split('\n').at(-1))).toEqual([
      '[file application/pdf]',
      '[file image/png]',
    ]);
  });

  it('fails clearly: too large, unsupported, nothing found, model down', async () => {
    const { run, importing, events } = setup();
    const fail = (input: ImportInput) =>
      Effect.map(Effect.exit(importing(input)), (exit) =>
        Exit.isFailure(exit) ? JSON.stringify(exit.cause) : 'succeeded'
      );
    // One database for all four: building one takes seconds (in CI, the
    // test ran out of time building one per case).
    const failures = await Effect.runPromise(
      Effect.provide(
        Effect.all([
          fail(file(new Uint8Array(5 * 1024 * 1024 + 1))),
          fail({ _tag: 'Text', text: 'x'.repeat(6 * 1024 * 1024) }),
          fail(file(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]))),
          fail({ _tag: 'Text', text: 'hi' }),
        ]),
        setup().layer
      )
    );
    expect(failures[0]).toContain('ImportTooLarge');
    expect(failures[1]).toContain('ImportTooLarge');
    expect(failures[2]).toContain('UnsupportedImport');
    expect(failures[3]).toContain('NothingToImport');

    // A model that finds nothing, and one that is down.
    const nothing = setup(fakeReader(() => emptyReply()));
    const empty = await Effect.runPromiseExit(
      Effect.provide(
        nothing.importing({ _tag: 'Text', text: RESUME_LINES.join('\n') }),
        nothing.layer
      )
    );
    expect(JSON.stringify(empty)).toContain('No resume could be found');
    const down = Layer.succeed(
      ResumeReader,
      ResumeReader.of({
        model: 'down',
        read: () => Effect.fail(new ImportFailed({ message: 'down' })),
        readFile: () => Effect.fail(new ImportFailed({ message: 'down' })),
      })
    );
    const broken = setup({ layer: down, calls: [] });
    const exit = await Effect.runPromiseExit(
      Effect.provide(
        broken.importing({ _tag: 'Text', text: RESUME_LINES.join('\n') }),
        broken.layer
      )
    );
    // Text it can read by rules comes back marked for checking, not an error.
    const fallback = Exit.isSuccess(exit) ? exit.value : undefined;
    expect(fallback?.resume).toMatchObject({
      basics: { name: 'Ada Lovelace', email: 'ada@example.com' },
      work: [
        {
          name: 'Analytical Engines Ltd',
          position: 'Programmer',
          startDate: '1842-01',
          endDate: '1843-09',
        },
      ],
    });
    expect(fallback?.withoutAi).toBe(true);
    expect(broken.events.at(-1)).toMatchObject({
      event: 'import_finished',
      properties: { ok: true, without_ai: true },
    });
    // Only what rules guessed is marked for checking; contacts are copied.
    expect(fallback?.confidence).toMatchObject({
      '/basics/name': 'low',
      '/work/0/position': 'low',
      '/work/0/name': 'low',
      '/basics/email': 'high',
      '/work/0/startDate': 'high',
    });
    // Text the rules find nothing in still fails as the model did.
    const nothingRead = await Effect.runPromiseExit(
      Effect.provide(
        broken.importing({
          _tag: 'Text',
          text: 'just some words with nothing a resume would have in them',
        }),
        broken.layer
      )
    );
    expect(JSON.stringify(nothingRead)).toContain('ImportFailed');
    expect(broken.events.at(-1)).toMatchObject({
      event: 'import_finished',
      properties: { ok: false, fields_found: 0 },
    });
    expect(await run(Effect.succeed(events.length))).toBe(0);
  });
});
