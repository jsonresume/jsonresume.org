import { describe, expect, it } from 'vitest';
import { withSchemaShapes } from './shapes.ts';

describe('dates that do not exist', () => {
  it('reads a day past the month end as its last day', () => {
    const dated = withSchemaShapes({
      work: [
        { name: 'A', startDate: '2020-04-31', endDate: '2020-06-31' },
        { name: 'B', startDate: '2015-02-29', endDate: '2016-02-30' },
        { name: 'C', startDate: '2019-09-31T00:00:00.000Z' },
      ],
      education: [{ institution: 'U', endDate: '2021-11-31 (expected)' }],
    });
    expect(dated['work']).toEqual([
      { name: 'A', startDate: '2020-04-30', endDate: '2020-06-30' },
      { name: 'B', startDate: '2015-02-28', endDate: '2016-02-29' },
      { name: 'C', startDate: '2019-09-30' },
    ]);
    expect(dated['education']).toEqual([
      { institution: 'U', endDate: '2021-11-30' },
    ]);
  });

  it('keeps the year of a month past 12 and the month of a day 00', () => {
    const dated = withSchemaShapes({
      awards: [
        { title: 'A', date: '2020-13-05' },
        { title: 'B', date: '2020-00' },
        { title: 'C', date: '2020-06-00' },
      ],
    });
    expect(dated['awards']).toEqual([
      { title: 'A', date: '2020' },
      { title: 'B', date: '2020' },
      { title: 'C', date: '2020-06' },
    ]);
  });

  it('leaves real dates as they are written', () => {
    const work = [
      { name: 'A', startDate: '2020-06-30', endDate: '2024-02-29' },
      { name: 'B', startDate: '2020-12', endDate: '2021' },
    ];
    expect(withSchemaShapes({ work })['work']).toEqual(work);
  });
});

describe('text written as a list of lines', () => {
  it('becomes one text, a line each', () => {
    const shaped = withSchemaShapes({
      education: [{ institution: 'U', summary: ['Thesis on X', 'Honours'] }],
      work: [{ name: 'A', description: ['Built it'] }],
    });
    expect(shaped['education']).toEqual([
      { institution: 'U', summary: 'Thesis on X\nHonours' },
    ]);
    expect(shaped['work']).toMatchObject([{ description: 'Built it' }]);
  });
});
