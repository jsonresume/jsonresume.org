import { describe, expect, it } from 'vitest';
import {
  type FeedbackQuestion,
  INLINE_QUESTIONS,
  isAsked,
  questionOn,
  QUESTIONS,
} from './questions';

const q = (id: string, from: string): FeedbackQuestion => ({
  id,
  from,
  text: id,
  ask: { sad: '?', okay: '?', happy: '?' },
});

describe('the week’s question', () => {
  it('is the latest that has started, and none before the first', () => {
    const list = [q('b', '2027-01-04'), q('a', '2026-12-10')];
    expect(
      questionOn(new Date('2026-12-09T12:00:00Z'), '/', list)
    ).toBeUndefined();
    expect(questionOn(new Date('2026-12-10T00:00:00Z'), '/', list)?.id).toBe(
      'a'
    );
    expect(questionOn(new Date('2027-01-03T23:59:59Z'), '/', list)?.id).toBe(
      'a'
    );
    expect(questionOn(new Date('2027-02-01T00:00:00Z'), '/', list)?.id).toBe(
      'b'
    );
  });

  it('asks a page the latest question aimed at it, and elsewhere the general one', () => {
    const list = [
      q('general', '2026-12-10'),
      { ...q('jobs', '2026-12-14'), where: ['/jobs', '/dashboard/jobs'] },
    ];
    const on = (date: string, path: string) =>
      questionOn(new Date(`${date}T12:00:00Z`), path, list)?.id;
    expect(on('2026-12-13', '/jobs')).toBe('general');
    expect(on('2026-12-14', '/jobs')).toBe('jobs');
    expect(on('2026-12-14', '/jobs/123')).toBe('jobs');
    expect(on('2026-12-14', '/dashboard/jobs')).toBe('jobs');
    expect(on('2026-12-14', '/jobsearch')).toBe('general');
    expect(on('2026-12-14', '/themes')).toBe('general');
    expect(on('2026-12-14', '')).toBe('general');
  });

  it('counts only asked questions as answerable', () => {
    const first = QUESTIONS[0];
    expect(first).toBeDefined();
    if (!first) return;
    expect(isAsked(first.id, new Date(`${first.from}T00:00:00Z`))).toBe(true);
    expect(isAsked(first.id, new Date('2000-01-01'))).toBe(false);
    expect(isAsked('made-up', new Date())).toBe(false);
  });

  it('keeps answers to inline questions, which the card never asks', () => {
    for (const x of INLINE_QUESTIONS) {
      expect(isAsked(x.id, new Date(`${x.from}T00:00:00Z`))).toBe(true);
      const before = new Date(`${x.from}T00:00:00Z`).getTime() - 1;
      expect(isAsked(x.id, new Date(before))).toBe(false);
      for (const day of ['2026-12-20', '2027-06-01'])
        for (const path of ['/start', '/', '/jobs'])
          expect(questionOn(new Date(day), path)?.id).not.toBe(x.id);
    }
  });

  it('has unique ids, real dates and a follow-up for every face', () => {
    const all = [...QUESTIONS, ...INLINE_QUESTIONS];
    const ids = all.map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const x of all) {
      expect(x.id.length).toBeLessThanOrEqual(64);
      expect(x.from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isNaN(Date.parse(x.from))).toBe(false);
      expect(Object.values(x.ask).every((a) => a.trim().length > 0)).toBe(true);
    }
  });
});
