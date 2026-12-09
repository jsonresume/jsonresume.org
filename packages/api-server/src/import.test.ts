import { RESUME_LINES, textPdf } from '@repo/resume-import/fixtures';
import { afterEach, describe, expect, it } from 'vitest';
import { testServer } from './test/server';

let server: ReturnType<typeof testServer>;
afterEach(() => server?.dispose());

const TEXT = RESUME_LINES.join('\n');

/** POST /api/import with a form, encoded as a browser sends it. */
const send = async (form: FormData) => {
  const encoded = new Request('https://encode.test', {
    method: 'POST',
    body: form,
  });
  return server.fetch('/api/import', {
    method: 'POST',
    body: await encoded.arrayBuffer(),
    headers: { 'content-type': encoded.headers.get('content-type') ?? '' },
  });
};

const upload = (bytes: Uint8Array, name: string, type: string) => {
  const form = new FormData();
  form.set('file', new Blob([new Uint8Array(bytes)], { type }), name);
  return send(form);
};

describe('POST /api/import', () => {
  it('imports pasted text signed out, repairs it, and never saves it', async () => {
    server = testServer();
    const response = await server.post('/api/import', { text: TEXT });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({
      resume: { basics: { name: 'Ada Lovelace' } },
      confidence: { '/basics/name': 'high' },
      kind: 'text',
      fields: 1,
      cached: false,
      warnings: ['Left out basics › email: Should be an email address.'],
    });
    expect(typeof body.ms).toBe('number');
    // Signed out: a one-off id, and no person made for it.
    expect(server.events.map((e) => e.event)).toEqual([
      'import_started',
      'import_finished',
    ]);
    expect(server.events[1]).toMatchObject({
      id: expect.stringMatching(/^import-/),
      properties: { kind: 'text', fields_found: 1, ok: true },
    });
    // The same text again comes from the cache.
    const again = await (
      await server.post('/api/import', { text: TEXT })
    ).json();
    expect(again.cached).toBe(true);
    expect(server.modelCalls).toHaveLength(1);
  });

  it('takes a file as multipart, and says what is wrong with others', async () => {
    server = testServer();
    const pdf = await upload(
      textPdf(RESUME_LINES),
      'cv.pdf',
      'application/pdf'
    );
    expect(pdf.status).toBe(200);
    expect(await pdf.json()).toMatchObject({
      kind: 'pdf',
      resume: { basics: { name: 'Ada Lovelace' } },
    });
    expect(server.modelCalls[0]).toContain('Computed Bernoulli numbers');

    // A photo, and a scan (a PDF with no text): the model sees the file.
    const png = await upload(
      new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]),
      'me.png',
      'image/png'
    );
    expect(png.status).toBe(200);
    expect(await png.json()).toMatchObject({ kind: 'image' });
    const scan = await upload(textPdf([]), 'scan.pdf', 'application/pdf');
    expect(scan.status).toBe(200);
    expect(await scan.json()).toMatchObject({ kind: 'pdf' });
    expect(
      server.modelCalls.slice(-2).map((c) => c.split('\n').at(-1))
    ).toEqual(['[file image/png]', '[file application/pdf]']);

    const gif = await upload(
      new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]),
      'me.gif',
      'image/gif'
    );
    expect(gif.status).toBe(415);
    expect(await gif.json()).toMatchObject({ _tag: 'UnsupportedImport' });

    const huge = await upload(
      new Uint8Array(5 * 1024 * 1024 + 10),
      'big.pdf',
      'application/pdf'
    );
    expect(huge.status).toBe(413);
    expect(await huge.json()).toMatchObject({ _tag: 'ImportTooLarge' });

    const form = new FormData();
    form.set('other', 'x');
    const empty = await send(form);
    expect(empty.status).toBe(422);

    // Both bodies are documented.
    const spec = await (await server.fetch('/api/openapi.json')).json();
    expect(
      Object.keys(spec.paths['/api/import'].post.requestBody.content).sort()
    ).toEqual(['application/json', 'multipart/form-data']);
  });

  it('limits signed-out callers per address, and signed-in ones more generously', async () => {
    server = testServer();
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++)
      statuses.push((await server.post('/api/import', { text: TEXT })).status);
    expect(statuses.slice(0, 10).every((s) => s === 200)).toBe(true);
    expect(statuses[10]).toBe(429);

    await server.post('/api/auth/signup', {
      email: 'ada@example.com',
      password: 'correct horse battery',
      username: 'ada',
    });
    const mine = await server.post('/api/import', { text: TEXT });
    expect(mine.status).toBe(200);
    expect(server.events.at(-1)).toMatchObject({
      event: 'import_finished',
      properties: { cached: true },
    });
    expect(server.events.at(-1)?.id).not.toMatch(/^import-/);
  });
});

describe('POST /api/import/pdf', () => {
  const resume = (countryCode?: string, name = 'Ada Lovelace') => ({
    basics: { name, ...(countryCode ? { location: { countryCode } } : {}) },
  });
  const pdf = (body: unknown) => server.post('/api/import/pdf', body);

  it('prints the unsaved preview signed out, on the paper where its owner lives', async () => {
    server = testServer();
    const a4 = await pdf({ resume: resume(), theme: 'elegant' });
    expect(a4.status).toBe(200);
    expect(a4.headers.get('content-type')).toContain('application/pdf');
    expect(new TextDecoder().decode(await a4.arrayBuffer())).toMatch(
      /^%PDF a4\n/
    );
    expect(server.prints[0]?.html).toContain('Ada Lovelace');

    await pdf({ resume: resume('US'), theme: 'elegant' });
    await pdf({ resume: resume('US'), theme: 'elegant', paper: 'a4' });
    expect(server.prints.map((p) => p.paper)).toEqual(['a4', 'letter', 'a4']);
    // Nothing kept, nobody made.
    expect(server.events).toEqual([]);
  });

  it('says so when the print fails, and limits prints per address', async () => {
    server = testServer();
    const failed = await pdf({
      resume: resume('', 'PDF-FAIL'),
      theme: 'elegant',
    });
    expect(failed.status).toBe(502);
    expect(await failed.json()).toMatchObject({ _tag: 'ImportFailed' });

    for (let i = 1; i < 20; i++)
      expect((await pdf({ resume: resume(), theme: 'elegant' })).status).toBe(
        200
      );
    const limited = await pdf({ resume: resume(), theme: 'elegant' });
    expect(limited.status).toBe(429);
  });
});
