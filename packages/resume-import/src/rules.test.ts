import { describe, expect, it } from 'vitest';
import { fromText } from './rules';

const resume = (lines: string[]) => fromText(lines.join('\n')).resume;

describe('reading a resume by rules', () => {
  it('reads the top lines, sections, jobs, schools and skills', () => {
    const got = resume([
      'Grace Hopper',
      'Senior Software Engineer',
      'grace@example.com | +1 555 010 0199 | Arlington, VA | linkedin.com/in/grace',
      'Professional Experience',
      'Senior Engineer at Navy Labs',
      'Jan 2019 – Present',
      '• Led the compiler team',
      '• Shipped COBOL',
      'Remington Rand | Programmer | 03/2015 - 12/2018',
      '- Wrote the first compiler',
      'EDUCATION',
      'Ph.D. in Mathematics, Yale University (1930 – 1934)',
      'Skills',
      'Languages: COBOL, FORTRAN',
      'Leadership, Teaching',
    ]);
    expect(got).toMatchObject({
      basics: {
        name: 'Grace Hopper',
        label: 'Senior Software Engineer',
        email: 'grace@example.com',
        phone: '+1 555 010 0199',
        location: { city: 'Arlington' },
        profiles: [
          { network: 'LinkedIn', url: 'https://linkedin.com/in/grace' },
        ],
      },
      work: [
        {
          position: 'Senior Engineer',
          name: 'Navy Labs',
          startDate: '2019-01',
          highlights: ['Led the compiler team', 'Shipped COBOL'],
        },
        {
          position: 'Programmer',
          name: 'Remington Rand',
          startDate: '2015-03',
          endDate: '2018-12',
          highlights: ['Wrote the first compiler'],
        },
      ],
      education: [
        {
          institution: 'Yale University',
          studyType: 'Ph.D.',
          area: 'Mathematics',
          startDate: '1930',
          endDate: '1934',
        },
      ],
      skills: [
        { name: 'Languages', keywords: ['COBOL', 'FORTRAN'] },
        { name: 'Leadership' },
        { name: 'Teaching' },
      ],
    });
    expect(
      (got as { work: Array<{ endDate?: string }> }).work[0]?.endDate
    ).toBeUndefined();
  });

  it('asks review about the names, titles and places it guessed, not what it copied', () => {
    const { unsure } = fromText(
      [
        'Ada Lovelace',
        'ada@example.com',
        'Experience',
        'Programmer, Analytical Engines Ltd 2019 - 2022',
        '- Built the tables.',
        'Education',
        'University of London 1835',
        'Skills',
        'Maths',
      ].join('\n')
    );
    expect(unsure.map((u) => u.path)).toEqual([
      '/basics/name',
      '/work/0/position',
      '/work/0/name',
      '/education/0/institution',
    ]);
    expect(unsure.every((u) => u.confidence === 'low')).toBe(true);
  });

  it('reads nothing from text with no name, email, job or school', () => {
    expect(resume(['just a few words', 'and another line of them'])).toEqual(
      {}
    );
  });

  it('reads text as themes print it into a PDF', () => {
    // Title and dates on one line, the company below, bullets without marks
    // and wrapped; a school with its year, the degree below; grouped skills.
    const got = resume([
      'Ada Lovelace',
      'Lead Programmer',
      'London, UK ada@example.com',
      'EXPERIENCE',
      'Clinical Lead (Analytics), Engines Feb 2022 – Present',
      'Analytical Engines Ltd',
      'Computed Bernoulli numbers on the engine for the first time, then',
      'wrote it up.',
      'Programmer Sep 2019 – Jan 2022Difference Works',
      'Built the tables.',
      'Education',
      'Somerville College Until 1835',
      'BSc, Mathematics',
      'Skills',
      'Maths Analysis, Calculus',
      'Writing Notes, Translation',
    ]);
    expect(got).toMatchObject({
      basics: {
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        location: { city: 'London' },
      },
      work: [
        {
          position: 'Clinical Lead (Analytics), Engines',
          name: 'Analytical Engines Ltd',
          startDate: '2022-02',
          highlights: [
            'Computed Bernoulli numbers on the engine for the first time, then wrote it up.',
          ],
        },
        {
          position: 'Programmer',
          name: 'Difference Works',
          startDate: '2019-09',
          endDate: '2022-01',
          highlights: ['Built the tables.'],
        },
      ],
      education: [
        {
          institution: 'Somerville College',
          studyType: 'BSc',
          area: 'Mathematics',
          endDate: '1835',
        },
      ],
      skills: [
        { name: 'Maths', keywords: ['Analysis', 'Calculus'] },
        { name: 'Writing', keywords: ['Notes', 'Translation'] },
      ],
    });
  });
});
