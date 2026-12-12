import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  formatDateRange,
  getRelativeTime,
  getDuration,
  normalizeDates,
} from '../dates.js';

const FIXED_NOW = new Date('2026-01-01T00:00:00Z');

describe('formatDateRange', () => {
  it('returns empty string when startDate is missing', () => {
    expect(formatDateRange({ startDate: '' })).toBe('');
    expect(formatDateRange({ startDate: null })).toBe('');
    expect(formatDateRange({ startDate: undefined })).toBe('');
  });

  it('renders a single date (no "Present") when endDate is undefined', () => {
    // An omitted endDate is a point in time (award/certificate/publication
    // date), NOT an ongoing range. It must render just the start with no
    // separator and no "Present" — single-date theme sections depend on this.
    const out = formatDateRange({ startDate: '2020-01-15' });
    expect(out).toContain('2020');
    expect(out).not.toContain('Present');
    expect(out).not.toContain(' - ');
  });

  it('shows "Present" for an ongoing role when endDate is null', () => {
    const out = formatDateRange({ startDate: '2020-01-15', endDate: null });
    expect(out).toContain('2020');
    expect(out).toContain('Present');
    expect(out).toContain(' - ');
  });

  it('distinguishes undefined (single date) from null (Present)', () => {
    expect(formatDateRange({ startDate: '2020-01-15' })).not.toBe(
      formatDateRange({ startDate: '2020-01-15', endDate: null })
    );
  });

  it('formats a closed range with start and end', () => {
    const out = formatDateRange({
      startDate: '2018-06-01',
      endDate: '2020-03-01',
    });
    expect(out).toContain('2018');
    expect(out).toContain('2020');
    expect(out).toContain(' - ');
    expect(out).not.toContain('Present');
  });

  it('supports long and numeric month formats', () => {
    expect(
      formatDateRange({ startDate: '2020-01-15', format: 'long' })
    ).toContain('January');
    expect(
      formatDateRange({ startDate: '2020-01-15', format: 'numeric' })
    ).toMatch(/01\/2020|01\s*2020/);
  });

  it('formats each end of a mixed-precision range independently', () => {
    expect(formatDateRange({ startDate: '2020', endDate: '2022-09' })).toBe(
      '2020 - Sep 2022'
    );
    expect(formatDateRange({ startDate: '2020-01', endDate: '2022' })).toBe(
      'Jan 2020 - 2022'
    );
  });

  it('honours the numbering system for year-only dates', () => {
    expect(
      formatDateRange({ startDate: '2020', numberingSystem: 'arab' })
    ).toBe('٢٠٢٠');
  });

  it('localizes the present label (fr-FR => Présent, de => Heute)', () => {
    expect(
      formatDateRange({
        startDate: '2020-01-15',
        endDate: null,
        locale: 'fr-FR',
      })
    ).toContain('Présent');
    expect(
      formatDateRange({ startDate: '2020-01-15', endDate: null, locale: 'de' })
    ).toContain('Heute');
  });

  it('honours an explicit presentLabel override', () => {
    expect(
      formatDateRange({
        startDate: '2020-01-15',
        endDate: null,
        presentLabel: 'Now',
      })
    ).toContain('Now');
  });

  it('returns an invalid start date string as-is (single date, undefined end)', () => {
    expect(formatDateRange({ startDate: 'not-a-date' })).toBe('not-a-date');
  });

  it('tags an invalid start date with Present when endDate is explicitly null', () => {
    expect(formatDateRange({ startDate: 'not-a-date', endDate: null })).toBe(
      'not-a-date - Present'
    );
  });

  it('accepts Date objects as well as strings', () => {
    expect(
      formatDateRange({ startDate: new Date('2021-05-01'), endDate: null })
    ).toContain('2021');
  });
});

describe('formatDateRange timezone safety (#450)', () => {
  // Date-only ISO strings are parsed as UTC midnight, so they must also be
  // FORMATTED in UTC — otherwise first-of-month dates shift back a month
  // (and Jan 1 a whole year) in any timezone west of UTC, e.g. '2020-01-01'
  // rendered as "Dec 2019" in America/Los_Angeles. These are exact-match
  // assertions so they fail in a shifted timezone: CI runs in UTC, and the
  // package test script re-runs the suite under TZ=America/Los_Angeles
  // (see package.json) for real west-of-UTC coverage.
  it('never shifts a first-of-month date (YYYY-MM-DD)', () => {
    expect(formatDateRange({ startDate: '2020-01-01' })).toBe('Jan 2020');
    expect(
      formatDateRange({ startDate: '2020-01-01', endDate: '2021-12-01' })
    ).toBe('Jan 2020 - Dec 2021');
  });

  it('never shifts year-month precision (YYYY-MM)', () => {
    expect(formatDateRange({ startDate: '2020-06' })).toBe('Jun 2020');
    expect(formatDateRange({ startDate: '2020-01' })).toBe('Jan 2020');
  });

  it('never shifts year precision (YYYY)', () => {
    expect(formatDateRange({ startDate: '2020' })).toBe('2020');
  });

  it.each(['long', 'numeric'])(
    'displays only the input year (YYYY) with the %s format',
    (format) => {
      expect(formatDateRange({ startDate: '2020', format })).toBe('2020');
    }
  );

  it('holds across long and numeric formats at the year boundary', () => {
    expect(formatDateRange({ startDate: '2021-01-01', format: 'long' })).toBe(
      'January 2021'
    );
    expect(
      formatDateRange({ startDate: '2021-01-01', format: 'numeric' })
    ).toBe('01/2021');
  });
});

describe('getRelativeTime', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(FIXED_NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('reports whole years ago', () => {
    expect(getRelativeTime('2020-01-01')).toBe('6 years ago');
  });

  it('drops the suffix when ago=false', () => {
    expect(getRelativeTime('2025-12-01', false)).toBe('1 month');
  });

  it('returns "just now" for the present moment', () => {
    expect(getRelativeTime(FIXED_NOW)).toBe('just now');
  });
});

describe('getDuration', () => {
  it('reports years and months between two dates', () => {
    expect(getDuration('2020-01-01', '2022-07-05')).toBe('2 years, 6 months');
  });

  it('reports whole years when no extra months', () => {
    expect(getDuration('2020-01-01', '2023-01-02')).toBe('3 years');
  });

  it('reports months when under a year', () => {
    expect(getDuration('2023-01-01', '2023-04-05')).toBe('3 months');
  });

  it('reports days when under a month', () => {
    expect(getDuration('2023-01-01', '2023-01-10')).toBe('9 days');
  });
});

describe('normalizeDates', () => {
  it('stringifies Date-valued date fields across sections', () => {
    const resume = {
      basics: { name: 'A' },
      work: [{ name: 'Co', startDate: new Date('2020-01-15T00:00:00Z') }],
    };
    const out = normalizeDates(resume);
    expect(out.work[0].startDate).toBe('2020-01-15');
  });

  it('leaves string date fields untouched', () => {
    const resume = { work: [{ startDate: '2020-01' }] };
    expect(normalizeDates(resume).work[0].startDate).toBe('2020-01');
  });

  it('does not coerce non-Date object/array date fields', () => {
    const resume = { work: [{ startDate: { y: 2020 } }] };
    expect(normalizeDates(resume).work[0].startDate).toEqual({ y: 2020 });
  });

  it('does not mutate the input resume', () => {
    const start = new Date('2020-01-15T00:00:00Z');
    const resume = { work: [{ startDate: start }] };
    normalizeDates(resume);
    expect(resume.work[0].startDate).toBe(start);
  });
});
