import { describe, expect, it } from 'vitest';
import { fromText } from './rules';

const work = (lines: string[]) =>
  (
    fromText(['Ada Lovelace', 'ada@example.com', ...lines].join('\n'))
      .resume as { work?: object[] }
  ).work;

describe('jobs still held, printed with their start only', () => {
  it('reads a company and its start under the title', () => {
    for (const company of [
      'Alpenstack Feb 2021',
      'Alpenstack • Feb 2021',
      'Alpenstack / Feb 2021',
    ])
      expect(
        work([
          'Experience',
          'Senior Account Manager',
          company,
          'Data platform for banks and insurers.',
          'Account Executive',
          'SwissDocs Mar 2018 – Jan 2021',
        ])
      ).toMatchObject([
        {
          position: 'Senior Account Manager',
          name: 'Alpenstack',
          startDate: '2021-02',
        },
        { position: 'Account Executive', name: 'SwissDocs' },
      ]);
  });

  it('takes no job from a highlight with a date under a title', () => {
    for (const [title, line] of [
      ['Team Lead', 'Promoted Mar 2020'],
      ['Product Manager', 'Shipped Jan 2021'],
      ['Engineering Lead', 'Employee of the Month Jun 2019'],
    ])
      expect(
        work([
          'Experience',
          'Senior Engineer',
          'Acme Corp',
          'Jan 2019 – Present',
          '- Built the billing system',
          title ?? '',
          line ?? '',
        ])
      ).toHaveLength(1);
  });

  it('keeps "Work" inside a section as text', () => {
    const got = fromText(
      [
        'Ada Lovelace',
        'ada@example.com',
        'Summary',
        'Backend engineer.',
        'Work',
        'Loves reliable systems.',
      ].join('\n')
    ).resume as { basics?: { summary?: string } };
    expect(got.basics?.summary).toContain('Loves reliable systems.');
  });

  it('takes no start from a highlight under a title', () => {
    expect(
      work([
        'Experience',
        'Engineer Jan 2019 – Dec 2020',
        'Acme',
        'Launched the app in Mar 2020',
      ])
    ).toHaveLength(1);
  });
});
