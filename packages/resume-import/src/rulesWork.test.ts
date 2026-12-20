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

  it('knows "Work" as the heading', () => {
    expect(
      work([
        'Work',
        'Senior Account Manager',
        'Alpenstack / Feb 2021 – Present',
      ])
    ).toMatchObject([
      { position: 'Senior Account Manager', name: 'Alpenstack' },
    ]);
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
