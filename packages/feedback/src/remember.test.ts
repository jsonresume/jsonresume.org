import { beforeEach, describe, expect, it } from 'vitest';
import type { FeedbackQuestion } from './questions';
import {
  due,
  finished,
  GAP_MS,
  PAGES_FIRST,
  QUIET_MS,
  quietOn,
  recall,
  remember,
  type Remembered,
  seen,
} from './remember';

const question: FeedbackQuestion = {
  id: 'q1',
  from: '2026-12-10',
  text: 'How is it?',
  ask: { sad: '?', okay: '?', happy: '?' },
};
const NOW = Date.parse('2026-12-20T12:00:00Z');
const ready: Remembered = { views: PAGES_FIRST, done: [] };

beforeEach(() => window.localStorage.clear());

describe('when the card may ask', () => {
  it('asks only after the first pages', () => {
    expect(due({ views: 0, done: [] }, question, '/jobs', NOW)).toBe(false);
    expect(due({ views: 2, done: [] }, question, '/jobs', NOW)).toBe(false);
    expect(due(ready, question, '/jobs', NOW)).toBe(true);
  });

  it('never asks on resume pages or in the middle of a task', () => {
    for (const path of [
      '/@ada',
      '/@ada/timeline',
      '/start',
      '/signin',
      '/signup/username',
      '/reset-password',
      '/oauth/authorize',
      '/emails',
      '/jobs/email/stop',
      '/dashboard/editor',
      '/dashboard/pathways',
      '/registry',
    ]) {
      expect(quietOn(path)).toBe(true);
      expect(due(ready, question, path, NOW)).toBe(false);
    }
    for (const path of [
      '/',
      '/jobs',
      '/themes',
      '/dashboard',
      '/dashboard/jobs',
    ])
      expect(quietOn(path)).toBe(false);
  });

  it('asks each question once, and never with no question', () => {
    expect(due(ready, undefined, '/jobs', NOW)).toBe(false);
    const answered = finished(ready, 'q1', false, NOW);
    expect(due(answered, question, '/jobs', NOW)).toBe(false);
    expect(due(answered, { ...question, id: 'q2' }, '/jobs', NOW)).toBe(true);
  });

  it('leaves two weeks between showings, and a month after ✕', () => {
    const shown = { ...ready, shownAt: NOW };
    expect(due(shown, question, '/jobs', NOW + GAP_MS - 1)).toBe(false);
    expect(due(shown, question, '/jobs', NOW + GAP_MS)).toBe(true);
    const closed = finished(ready, 'q1', true, NOW);
    expect(closed.quietUntil).toBe(NOW + QUIET_MS);
    const next = { ...question, id: 'q2' };
    expect(due(closed, next, '/jobs', NOW + QUIET_MS - 1)).toBe(false);
    expect(due(closed, next, '/jobs', NOW + QUIET_MS)).toBe(true);
  });
});

describe('what the browser remembers', () => {
  it('counts pages up to the first few and keeps the rest', () => {
    remember(seen);
    remember(seen);
    remember(seen);
    remember(seen);
    expect(recall().views).toBe(PAGES_FIRST);
    remember((r) => finished(r, 'q1', true, NOW));
    expect(recall()).toEqual({
      views: PAGES_FIRST,
      done: ['q1'],
      quietUntil: NOW + QUIET_MS,
    });
  });

  it('reads anything unexpected as nothing remembered', () => {
    for (const junk of ['not json', '42', '{"views":"9","done":[1,"q"]}']) {
      window.localStorage.setItem('jr:feedback', junk);
      const r = recall();
      expect(r.views).toBe(0);
      expect(r.done.every((d) => typeof d === 'string')).toBe(true);
    }
  });
});
