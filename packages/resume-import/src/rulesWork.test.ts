import { describe, expect, it } from 'vitest';
import { isoDate } from './dates';
import { fromText } from './rules';
import { unspaced } from './rulesDates';
import { headingOf } from './rulesSections';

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

  it('reads "Work" as the heading when dates follow and nothing else heads the jobs', () => {
    expect(
      work([
        'Summary',
        'Backend engineer.',
        'Work',
        'Fieldwise 2021-01 - present',
        'Engineering Manager',
        '- Lead two teams.',
        'Pixelbridge 2015-06 - 2020-12',
        'Tech Lead',
        '- Led a team of six.',
      ])
    ).toEqual([
      {
        position: 'Engineering Manager',
        name: 'Fieldwise',
        startDate: '2021-01',
        highlights: ['Lead two teams.'],
      },
      {
        position: 'Tech Lead',
        name: 'Pixelbridge',
        startDate: '2015-06',
        endDate: '2020-12',
        highlights: ['Led a team of six.'],
      },
    ]);
  });

  it('keeps "Work" as text under another jobs heading or a project', () => {
    const got = fromText(
      [
        'Ada Lovelace',
        'Experience',
        'Acme 2019 - 2021',
        'Engineer',
        'Projects',
        'Billing rewrite',
        'Work',
        'Shipped in 2020 - 2021',
      ].join('\n')
    ).resume as { work?: unknown[]; projects?: unknown[] };
    expect(got.work).toHaveLength(1);
    expect(JSON.stringify(got.projects)).toContain('Shipped');
  });

  it('keeps "Work" as text in a project, volunteering, a skills group or "Selected Work"', () => {
    for (const lines of [
      [
        'Projects',
        'Billing rewrite',
        'Work',
        '2020 - 2021',
        'Search tool',
        '2021 - 2022',
      ],
      [
        'Volunteer',
        'Red Cross',
        'Work',
        'Jan 2015 – Dec 2016',
        'Hospice',
        'Feb 2010 – May 2012',
      ],
      [
        'Skills',
        'Python, SQL',
        'Work',
        'AWS Solutions Architect 2019 – 2022',
        'Education',
        'Leeds University',
        '2010 – 2013',
      ],
      [
        'Summary',
        'Designer. Selected',
        'Work',
        'Nike poster series 2019 - 2020',
        'Adidas mural 2020 - 2021',
      ],
    ])
      expect(work(lines) ?? []).toEqual([]);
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
  it('reads East Asian and letter-spaced dates', () => {
    expect(isoDate('2021年2月')).toBe('2021-02');
    expect(isoDate('2021년 2월')).toBe('2021-02');
    expect(
      work(['職歴', 'Senior Account Manager 2021年2月 – 現在', 'Alpenstack'])
    ).toMatchObject([{ startDate: '2021-02' }]);
    expect(
      work(['경력', 'Senior Account Manager 2021년 2월 – 현재', 'Alpenstack'])
    ).toMatchObject([{ startDate: '2021-02' }]);
    expect(unspaced('Senior Account Manager F E B 2 0 2 1')).toBe(
      'Senior Account Manager FEB 2021'
    );
    expect(unspaced('FE B 2 0 2 1 – P R E S E N T')).toContain('FEB 2021');
    // Letters that don't spell a month stay as they are.
    expect(unspaced('A B C 1 2 3 4')).toBe('A B C 1 2 3 4');
    expect(unspaced('J A N E 1 9 9 9')).toBe('J A N E 1 9 9 9');
    expect(unspaced('Acme J A N 2 0 2 0 – P R E S E N T')).toBe(
      'Acme JAN 2020 – PRESENT'
    );
  });

  it('knows split two-word headings, Study and Toolkit', () => {
    expect(headingOf('WO R K EX PE R IE NCE')).toBe('work');
    expect(headingOf('STUDY')).toBe('education');
    expect(headingOf('TOOLKIT')).toBe('skills');
    // A project or a line called Study or Toolkit stays text.
    expect(headingOf('Study')).toBeUndefined();
    expect(headingOf('Toolkit')).toBeUndefined();
    expect(headingOf('Case Study')).toBeUndefined();
  });
});

describe('jobs with their heading under a dates-only line', () => {
  it('reads "Title at Company" under the dates, past the last highlight', () => {
    expect(
      work([
        'Work Experience',
        'Jan 2021 - Current',
        'Engineering Manager at Fieldwise',
        'Lead two teams owning scheduling and the mobile app.',
        'Jun 2015 - Dec 2020',
        'Senior Software Engineer, then Tech Lead at Pixelbridge',
        'Mentored five engineers.',
      ])
    ).toEqual([
      {
        position: 'Engineering Manager',
        name: 'Fieldwise',
        startDate: '2021-01',
        highlights: ['Lead two teams owning scheduling and the mobile app.'],
      },
      {
        position: 'Senior Software Engineer, then Tech Lead',
        name: 'Pixelbridge',
        startDate: '2015-06',
        endDate: '2020-12',
        highlights: ['Mentored five engineers.'],
      },
    ]);
  });

  it('reads the company above the dates and its title under them', () => {
    expect(
      work([
        'Experience',
        'Fieldwise',
        'January 2021 – Present',
        'Engineering Manager',
        'Lead two teams.',
      ])
    ).toEqual([
      {
        position: 'Engineering Manager',
        name: 'Fieldwise',
        startDate: '2021-01',
        highlights: ['Lead two teams.'],
      },
    ]);
  });

  it('reads titles of every shape before "at"', () => {
    for (const title of [
      'Head of Growth',
      'VP Sales',
      'Founder & CEO',
      'CTO',
      'Director of Sales',
      'Head of Product, EMEA',
    ])
      expect(
        work(['Experience', 'Jan 2021 – Current', `${title} at Acme`])
      ).toEqual([{ position: title, name: 'Acme', startDate: '2021-01' }]);
  });

  it('keeps a highlight with "at" in it as a highlight', () => {
    for (const line of [
      'Presented at KubeCon 2022',
      'Hired 5 engineers at Acme',
      'Leeds University at Bramley Campus',
    ]) {
      const jobs = work([
        'Experience',
        '- Built billing',
        'Jan 2021 – Current',
        line,
      ]) as Array<{ position?: string }>;
      expect(jobs.map((j) => j.position)).not.toContain(line.split(' at ')[0]);
    }
  });

  it('keeps a title above the dates and a highlight ending in "manager"', () => {
    const jobs = work([
      'Experience',
      'Product Designer',
      'Jan 2019 – Dec 2020',
      'Acme Studio',
      'Acme — Berlin',
      'Mar 2021 – Present',
      'Partnered with the product manager',
    ]) as Array<{ position?: string; name?: string }>;
    expect(jobs[0]).toMatchObject({
      position: 'Product Designer',
      name: 'Acme Studio',
    });
    expect(jobs.map((j) => j.position)).not.toContain(
      'Partnered with the product manager'
    );
  });
});
