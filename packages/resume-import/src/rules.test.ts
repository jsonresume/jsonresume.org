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

  // Pasted text read by rules while the model was out (12-13..19): a median
  // of 7 fields, most only a name and contacts. These are the shapes found.
  it('reads a profile copied from LinkedIn', () => {
    const got = resume([
      'Jane Doe',
      'Experience',
      'Senior Software Engineer',
      'Acme Corp · Full-time',
      'Jan 2020 - Present · 4 yrs 11 mos',
      'Built the payments API.',
      'Software Engineer',
      'Widgets Ltd',
      'Mar 2016 - Dec 2019 · 3 yrs 10 mos',
    ]);
    expect(got['work']).toEqual([
      {
        position: 'Senior Software Engineer',
        name: 'Acme Corp',
        startDate: '2020-01',
        highlights: ['Built the payments API.'],
      },
      {
        position: 'Software Engineer',
        name: 'Widgets Ltd',
        startDate: '2016-03',
        endDate: '2019-12',
      },
    ]);
  });

  it('knows headings that are decorated, spaced out or two in one', () => {
    const got = resume([
      'Maria Lopez',
      'Career Objective',
      'To care for patients.',
      '— EXPERIENCE —',
      'Nurse, City Hospital',
      '2018 - Present',
      'Educational Qualification',
      'BSN, State University, 2017',
      'S K I L L S & T O O L S',
      'Triage, Epic',
      'Training & Development',
    ]);
    expect(got).toMatchObject({
      basics: { name: 'Maria Lopez', summary: 'To care for patients.' },
      work: [{ position: 'Nurse', name: 'City Hospital', startDate: '2018' }],
      education: [{ institution: 'State University', area: 'BSN' }],
    });
    // A line in a list that starts like a heading stays in its section.
    expect(got['skills']).toEqual([
      { name: 'Triage' },
      { name: 'Epic' },
      { name: 'Training & Development' },
    ]);
  });

  it('reads "Till Date" as a job still held', () => {
    const got = resume([
      'Rahul Kumar',
      'Professional Experience',
      'Software Developer, Infosys Ltd',
      'June 2019 – Till Date',
      'Trainee, TCS',
      'Jan 2018 to date',
    ]);
    expect(got['work']).toEqual([
      {
        position: 'Software Developer',
        name: 'Infosys Ltd',
        startDate: '2019-06',
      },
      { position: 'Trainee', name: 'TCS', startDate: '2018-01' },
    ]);
  });

  it('finds jobs by their dates when there are no headings', () => {
    const got = resume([
      'Tom Smith',
      'tom@example.com',
      'Barista, Blue Cafe',
      '2021 - 2023',
      'Made coffee.',
    ]);
    expect(got).toEqual({
      basics: { name: 'Tom Smith', email: 'tom@example.com' },
      work: [
        {
          position: 'Barista',
          name: 'Blue Cafe',
          startDate: '2021',
          endDate: '2023',
          highlights: ['Made coffee.'],
        },
      ],
    });
  });

  it('keeps job titles, highlights and words that only look like headings or dates', () => {
    const got = resume([
      'Jane Doe',
      'Experience',
      'Acme Corp',
      'Education & Outreach Manager',
      'Jan 2019 – Present',
      'Built the Developer portal',
      'Migrated reporting to Postgres',
      'Jan 2017 – Dec 2018',
      'Initech Ltd',
      '- Skills',
      'Analyst 2015 – Presentation Lead',
    ]);
    const work = got['work'] as Array<Record<string, unknown>>;
    expect(work[0]).toMatchObject({
      position: 'Education & Outreach Manager',
      startDate: '2019-01',
      highlights: ['Built the Developer portal'],
    });
    // An unbulleted line above the dates stays a guess (review asks about it).
    expect(work[1]).toMatchObject({
      name: 'Initech Ltd',
      highlights: ['Skills', 'Analyst 2015 – Presentation Lead'],
    });
    expect(got['education']).toBeUndefined();
  });

  // Shapes common in PDFs and Word files (12-19): a template, two columns,
  // Europass.
  it('reads a Word template: a phone in brackets, the company and its city', () => {
    const got = resume([
      'SARAH JOHNSON',
      'New York, NY • (555) 123-4567 • sarah@example.com',
      'EXPERIENCE',
      'MARKETING MANAGER',
      'Bright Media Inc., New York, NY',
      '2019 – Present',
      '• Led a team of 6.',
    ]);
    expect(got).toMatchObject({
      basics: { name: 'SARAH JOHNSON', phone: '(555) 123-4567' },
      work: [
        {
          position: 'MARKETING MANAGER',
          name: 'Bright Media Inc.',
          location: 'New York, NY',
          startDate: '2019',
          highlights: ['Led a team of 6.'],
        },
      ],
    });
  });

  it('reads "Company | dates" under its title', () => {
    const got = resume([
      'Alex Kim',
      'Experience',
      'Senior Software Engineer',
      'Stripe | 2021 - Present',
      'Built billing infrastructure.',
      'Software Engineer',
      'Amazon | 2018 - 2021',
    ]);
    expect(got['work']).toEqual([
      {
        position: 'Senior Software Engineer',
        name: 'Stripe',
        startDate: '2021',
        highlights: ['Built billing infrastructure.'],
      },
      {
        position: 'Software Engineer',
        name: 'Amazon',
        startDate: '2018',
        endDate: '2021',
      },
    ]);
  });

  it('reads a Europass CV: its title line, day-first dates, the place', () => {
    const got = resume([
      'Curriculum Vitae',
      'Anna Müller',
      'WORK EXPERIENCE',
      '01/03/2019 – CURRENT Berlin, Germany',
      'PRODUCT DESIGNER ACME GMBH',
      '15/09/2016 – 28/02/2019 Munich, Germany',
      'UX DESIGNER WIDGETS AG',
    ]);
    expect(got).toMatchObject({
      basics: { name: 'Anna Müller' },
      work: [
        {
          position: 'PRODUCT DESIGNER ACME GMBH',
          location: 'Berlin, Germany',
          // 01/03: either could be the month, so only the year.
          startDate: '2019',
        },
        {
          position: 'UX DESIGNER WIDGETS AG',
          location: 'Munich, Germany',
          startDate: '2016-09',
          endDate: '2019-02',
        },
      ],
    });
  });

  it('keeps a company with "Inc.", a title over a dated place, a highlight', () => {
    const got = resume([
      'Jane Doe',
      'Experience',
      'Senior Engineer',
      'Mar 2019 – Present, Austin, TX',
      'ACME CORP',
      '• Built things',
      'Engineer',
      'Acme, Inc., NY',
      '2016 – 2019',
      'Designer tools adopted by five teams',
      'Globex | Jan 2014 – Dec 2015',
    ]);
    const work = got['work'] as Array<Record<string, unknown>>;
    expect(work[0]).toMatchObject({ position: 'Senior Engineer' });
    expect(work[1]).toMatchObject({
      position: 'Engineer',
      name: 'Acme, Inc., NY',
      highlights: ['Designer tools adopted by five teams'],
    });
    expect(work[2]?.['position']).not.toBe(
      'Designer tools adopted by five teams'
    );
  });

  it('reads degrees above, below or beside their school, and their dates', () => {
    const got = resume([
      'Jake Ryan',
      'Education',
      'Southwestern University Georgetown, TX',
      'Bachelor of Arts in Computer Science Aug. 2018 – May 2021',
      'Stanford University',
      'MS in Computer Science',
      '2016 - 2018',
      'Skills',
      'Go',
    ]);
    expect(got['education']).toEqual([
      {
        institution: 'Southwestern University Georgetown',
        studyType: 'Bachelor of Arts',
        area: 'Computer Science',
        startDate: '2018-08',
        endDate: '2021-05',
      },
      {
        institution: 'Stanford University',
        studyType: 'MS',
        area: 'Computer Science',
        startDate: '2016',
        endDate: '2018',
      },
    ]);
  });

  it('pairs each school with its own degree when degrees come first', () => {
    const got = resume([
      'Sarah Johnson',
      'Education',
      'Master of Arts in History',
      'New York University, 2017',
      'Bachelor of Arts in English',
      'Boston University, 2015',
      '2010 - 2011',
      'MBA',
    ]);
    expect(got['education']).toEqual([
      {
        institution: 'New York University',
        studyType: 'Master of Arts',
        area: 'History',
        endDate: '2017',
      },
      {
        institution: 'Boston University',
        studyType: 'Bachelor of Arts',
        area: 'English',
        endDate: '2015',
      },
    ]);
  });

  it('keeps two-letter degrees, a degree below in a degrees-first list, dates to one school', () => {
    const edu = (lines: string[]) =>
      resume(['Ann Lee', 'Education', ...lines])['education'];
    expect(edu(['University of X, BA, 2015'])).toEqual([
      { institution: 'University of X', studyType: 'BA', endDate: '2015' },
    ]);
    expect(
      edu([
        'Bachelor of Science in Marketing',
        'Boston University, 2015',
        'Harvard University',
        'MBA',
      ])
    ).toEqual([
      {
        institution: 'Boston University',
        studyType: 'Bachelor of Science',
        area: 'Marketing',
        endDate: '2015',
      },
      { institution: 'Harvard University', studyType: 'MBA' },
    ]);
    expect(
      edu(['Boston University', 'Harvard University', 'Aug 2015 – May 2019'])
    ).toEqual([
      { institution: 'Boston University' },
      {
        institution: 'Harvard University',
        startDate: '2015-08',
        endDate: '2019-05',
      },
    ]);
    expect(
      edu([
        'Bachelor of Arts 2014',
        'Master of Science 2016',
        'Boston University',
      ])
    ).toEqual([
      {
        institution: 'Boston University',
        studyType: 'Master of Science',
        endDate: '2016',
      },
    ]);
  });
});
