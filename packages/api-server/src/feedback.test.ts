import { INLINE_QUESTIONS, QUESTIONS } from '@repo/feedback';
import { afterEach, describe, expect, it } from 'vitest';
import { testServer } from './test/server';

let server: ReturnType<typeof testServer>;
afterEach(() => server?.dispose());

const question = QUESTIONS[0]?.id ?? '';

describe('feedback', () => {
  it('keeps a face from anyone, then one comment by its id', async () => {
    server = testServer();
    const answered = await server.post('/api/feedback/answer', {
      question,
      score: 'sad',
      path: '/jobs?q=rust#top',
    });
    expect(answered.status).toBe(200);
    const { id } = (await answered.json()) as { id: string };
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    const comment = (text: string) =>
      server.post('/api/feedback/comment', { id, comment: text });
    expect(await (await comment('Filters reset')).json()).toEqual({
      saved: true,
    });
    expect(await (await comment('Again')).json()).toEqual({ saved: false });
    const rows = await server.sql`
      SELECT question, score, path, comment, user_id, source FROM app.feedback
    `;
    expect(rows).toEqual([
      {
        question,
        score: 'sad',
        path: '/jobs',
        comment: 'Filters reset',
        user_id: null,
        source: 'web',
      },
    ]);
  });

  it('keeps answers to the questions asked in a page, as after an import', async () => {
    server = testServer();
    for (const { id: inline } of INLINE_QUESTIONS) {
      const answered = await server.post('/api/feedback/answer', {
        question: inline,
        score: 'okay',
        path: '/start',
      });
      const { id } = (await answered.json()) as { id: string };
      expect(id).toMatch(/^[0-9a-f-]{36}$/);
    }
    const rows = await server.sql`SELECT question FROM app.feedback`;
    expect(rows.map((r) => r['question']).sort()).toEqual([
      'start-import-ai',
      'start-import-rules',
    ]);
  });

  it('keeps a signed-in answer with the account', async () => {
    server = testServer();
    const user = (await (
      await server.post('/api/auth/signup', {
        email: 'ada@example.com',
        password: 'correct horse battery',
        username: 'ada',
      })
    ).json()) as { id: string };
    await server.post('/api/feedback/answer', {
      question,
      score: 'happy',
      path: '/dashboard',
    });
    const { id } = (await (
      await server.post('/api/feedback/answer', {
        question,
        score: 'okay',
        path: '/dashboard',
      })
    ).json()) as { id: string };
    await server.post('/api/feedback/comment', {
      id,
      comment: 'Ask me anything',
      reply: true,
    });
    // The second face replaced the first: one answer per account.
    const rows = await server.sql`
      SELECT user_id, score, reply_ok FROM app.feedback ORDER BY created_at
    `;
    expect(rows).toEqual([{ user_id: user.id, score: 'okay', reply_ok: true }]);
  });

  it('lets go of questions never asked, and refuses other faces and long text', async () => {
    server = testServer();
    const unknown = await server.post('/api/feedback/answer', {
      question: 'made-up',
      score: 'okay',
      path: '/',
    });
    expect(await unknown.json()).toEqual({ id: '' });
    const face = await server.post('/api/feedback/answer', {
      question,
      score: 'great',
      path: '/',
    });
    expect(face.status).toBe(400);
    const long = await server.post('/api/feedback/comment', {
      id: '00000000-0000-4000-8000-000000000000',
      comment: 'x'.repeat(2001),
    });
    expect(long.status).toBe(400);
    expect(await server.sql`SELECT id FROM app.feedback`).toEqual([]);
  });

  it('caps answers from one address', async () => {
    server = testServer();
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++)
      statuses.push(
        (
          await server.post('/api/feedback/answer', {
            question,
            score: 'okay',
            path: '/',
          })
        ).status
      );
    expect(statuses.slice(0, 10).every((s) => s === 200)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});
