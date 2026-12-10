import { describe, expect, it } from 'vitest';
import {
  type FeedbackQuestion,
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
    expect(questionOn(new Date('2026-12-09T12:00:00Z'), list)).toBeUndefined();
    expect(questionOn(new Date('2026-12-10T00:00:00Z'), list)?.id).toBe('a');
    expect(questionOn(new Date('2027-01-03T23:59:59Z'), list)?.id).toBe('a');
    expect(questionOn(new Date('2027-02-01T00:00:00Z'), list)?.id).toBe('b');
  });

  it('counts only asked questions as answerable', () => {
    const first = QUESTIONS[0];
    expect(first).toBeDefined();
    if (!first) return;
    expect(isAsked(first.id, new Date(`${first.from}T00:00:00Z`))).toBe(true);
    expect(isAsked(first.id, new Date('2000-01-01'))).toBe(false);
    expect(isAsked('made-up', new Date())).toBe(false);
  });

  it('has unique ids, real dates and a follow-up for every face', () => {
    const ids = QUESTIONS.map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const x of QUESTIONS) {
      expect(x.id.length).toBeLessThanOrEqual(64);
      expect(x.from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isNaN(Date.parse(x.from))).toBe(false);
      expect(Object.values(x.ask).every((a) => a.trim().length > 0)).toBe(true);
    }
  });
});
