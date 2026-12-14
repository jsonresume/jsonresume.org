import { describe, expect, it } from 'vitest';
import { jobDescription, salaryText, whereText } from './format';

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

describe('jobDescription', () => {
  const job = {
    title: 'AI Writing Specialist',
    company: 'Habi Labs',
    remote: 'remote_region' as const,
    remoteRegions: ['US', 'Canada'],
    location: null,
    employmentType: 'part_time' as const,
    salary: '$25 USD/hour',
    salaryMin: 50_000,
    salaryMax: 50_000,
    summary: 'Habi Labs explores practical uses of AI.',
  };

  it('says a country once, when the remote regions already name it', () => {
    expect(whereText({ ...job, location: 'US' })).toBe('Remote (US, Canada)');
    expect(whereText({ ...job, location: 'Austin, TX, US' })).toBe(
      'Remote (US, Canada) · Austin, TX, US'
    );
  });

  it('puts where, the kind of job and the pay before the summary', () => {
    expect(jobDescription(job)).toBe(
      'Remote (US, Canada) · Part-time · $25 USD/hour. Habi Labs explores practical uses of AI.'
    );
  });

  it('says only what the post says, and falls back to the title', () => {
    expect(
      jobDescription({
        ...job,
        remote: 'onsite',
        remoteRegions: [],
        location: 'Berlin',
        employmentType: 'unspecified',
        salary: null,
        salaryMin: null,
        salaryMax: null,
      })
    ).toBe('On-site · Berlin. Habi Labs explores practical uses of AI.');
    expect(
      jobDescription({
        ...job,
        remote: 'unspecified',
        remoteRegions: [],
        employmentType: 'unspecified',
        salary: null,
        salaryMin: null,
        salaryMax: null,
        summary: '',
      })
    ).toBe('AI Writing Specialist at Habi Labs.');
  });
});
