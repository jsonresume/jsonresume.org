import { describe, expect, it } from 'vitest';
import { salaryText } from './format';

const pay = (
  salary: string | null,
  salaryMin: number | null,
  salaryMax: number | null
) => salaryText({ salary, salaryMin, salaryMax });

describe('salaryText', () => {
  it('shows dollars a year as numbers', () => {
    expect(pay('$200-260K + equity', 200_000, 260_000)).toBe('$200k–$260k');
    expect(pay(null, 150_000, 150_000)).toBe('$150k');
  });

  it('shows converted pay in the post’s own words', () => {
    expect(pay('£80k', 100_000, 100_000)).toBe('£80k');
    expect(pay('Paid, $10.35 – $13.95 / hour', 20_700, 27_900)).toBe(
      'Paid, $10.35 – $13.95 / hour'
    );
  });

  it('marks converted numbers as approximate when the words are too long', () => {
    expect(
      pay(
        '$75–100/hr (Technical Product Lead); $70–95/hr (Prototype Developer)',
        150_000,
        200_000
      )
    ).toBe('≈ $150k–$200k a year');
  });

  it('keeps short words without numbers, and drops long ones', () => {
    expect(pay('Competitive', null, null)).toBe('Competitive');
    expect(pay('x'.repeat(41), null, null)).toBeNull();
  });
});
