import { describe, expect, it } from 'vitest';
import { isoDate } from './dates';
import { dates, unwrapped } from './rulesDates';
import { fromText } from './rules';
import { headingOf } from './rulesSections';

/** Lines as our own themes' PDFs print them (scripts/import-pdf-fixtures.ts). */
const read = (lines: string[]) =>
  fromText(['Ada Lovelace', 'ada@example.com', ...lines].join('\n')).resume;

describe('resumes printed by themes', () => {
  it('reads a fluency on the line under its language', () => {
    expect(
      read([
        'Languages',
        'German',
        'Native speaker',
        'English',
        'Full professional',
        'Spanish',
      ])
    ).toMatchObject({
      languages: [
        { language: 'German', fluency: 'Native speaker' },
        { language: 'English', fluency: 'Full professional' },
        { language: 'Spanish' },
      ],
    });
  });

  it('reads languages after a space, and several on one line', () => {
    expect(
      read([
        'Languages',
        'German Native speaker',
        'English — Full professional French — Professional working',
      ])
    ).toMatchObject({
      languages: [
        { language: 'German', fluency: 'Native speaker' },
        { language: 'English', fluency: 'Full professional' },
        { language: 'French', fluency: 'Professional working' },
      ],
    });
  });

  it('keeps a Languages list of programming languages as skills', () => {
    const r = read(['Languages', 'TypeScript', 'Native speaker']);
    expect(r).not.toHaveProperty('languages');
  });

  it('reads a job still held, printed with its start only', () => {
    expect(
      read([
        'Experience',
        'Senior Account Manager',
        'Alpenstack',
        'Feb 2021',
        'Data platform for banks.',
        'Account Executive Mar 2018 – Jan 2021',
        'SwissDocs',
        'Sold to mid-sized companies.',
      ])
    ).toMatchObject({
      work: [
        {
          position: 'Senior Account Manager',
          name: 'Alpenstack',
          startDate: '2021-02',
          highlights: ['Data platform for banks.'],
        },
        {
          position: 'Account Executive',
          name: 'SwissDocs',
          startDate: '2018-03',
          endDate: '2021-01',
        },
      ],
    });
    expect(
      read(['Experience', 'Senior Engineer Feb, 2021', 'Acme', 'Built it.'])
    ).toMatchObject({
      work: [
        { position: 'Senior Engineer', name: 'Acme', startDate: '2021-02' },
      ],
    });
  });

  it('leaves a year in a sentence alone', () => {
    const r = read([
      'Experience',
      'Engineer, Acme',
      'Jan 2019 – Dec 2020',
      'Grew revenue in Mar 2020',
      'Shipped the app.',
    ]) as { work?: unknown[] };
    expect(r.work).toHaveLength(1);
  });

  it('knows numbered and translated headings', () => {
    expect(headingOf('03 / Skills')).toBe('skills');
    expect(headingOf('2. Experience')).toBe('work');
    expect(headingOf('Berufserfahrung')).toBe('work');
    expect(headingOf('Experiencia laboral')).toBe('work');
    expect(headingOf('Expérience professionnelle')).toBe('work');
    expect(headingOf('Formação')).toBe('education');
    expect(headingOf('Compétences')).toBe('skills');
    expect(headingOf('Idiomas')).toBe('languages');
    expect(headingOf('職歴')).toBe('work');
    expect(headingOf('스킬')).toBeUndefined();
    expect(headingOf('3 Engineers')).toBeUndefined();
  });

  it('keeps highlights with a date as highlights', () => {
    for (const line of [
      'Promoted to Lead Engineer in Feb 2021',
      'Jan 2020 Hackathon Winner',
      'Spoke at React Conf May 2019',
      'Oct 2020 Employee of the Year',
    ]) {
      const r = read([
        'Experience',
        'Engineer Jan 2019 – Dec 2022 Acme',
        line,
        'Built billing',
      ]) as { work?: Array<{ highlights?: string[] }> };
      expect(r.work).toHaveLength(1);
      expect(r.work?.[0]?.highlights).toContain(line);
    }
  });

  it('leaves numbered list lines, skills after a language and "and" alone', () => {
    expect(headingOf('10 Experience')).toBeUndefined();
    expect(headingOf('3 Awards')).toBeUndefined();
    expect(headingOf('01 Education')).toBe('education');
    const r = read([
      'Languages',
      'German',
      'Basic Python',
      'English and French',
    ]) as { languages?: unknown[]; skills?: Array<{ name: string }> };
    // As before: not split into "English and" and "French".
    expect(r.languages).toEqual([{ language: 'German' }]);
    expect(JSON.stringify(r.skills)).toContain('Basic Python');
  });

  it('reads a name set a word to a line, and not a headline as the name', () => {
    const top = (lines: string[]) =>
      (
        fromText([...lines, 'Experience'].join('\n')).resume as {
          basics?: { name?: string; label?: string };
        }
      ).basics;
    expect(
      top(['Rachel', 'Thompson', 'Engineering Manager', 'rachel@example.com'])
    ).toMatchObject({ name: 'Rachel Thompson', label: 'Engineering Manager' });
    expect(
      top(['Account Manager', 'Noah Fischer', 'noah@example.com'])
    ).toMatchObject({ name: 'Noah Fischer' });
    expect(top(['Tom Head', 'tom@example.com'])).toMatchObject({
      name: 'Tom Head',
    });
    expect(top(['NOAH FISCHER', 'noah@example.com'])).toMatchObject({
      name: 'NOAH FISCHER',
    });
  });

  it('joins no words that make no name', () => {
    const name = (lines: string[]) =>
      (
        fromText([...lines, 'x@example.com', 'Experience'].join('\n'))
          .resume as { basics?: { name?: string } }
      ).basics?.name;
    expect(name(['Python', 'Java', 'Jane Smith'])).toBe('Jane Smith');
    expect(name(['Resume', 'Jane', 'Smith'])).toBe('Jane Smith');
    expect(name(['London', 'UK'])).toBeUndefined();
    expect(name(['Contact', 'Email'])).toBeUndefined();
    expect(name(['Designer', 'Rachel', 'Thompson'])).toBe('Rachel Thompson');
  });
  it('knows letter-spaced headings the PDF kerned or styled in parts', () => {
    expect(headingOf('E D U C AT I O N')).toBe('education');
    expect(headingOf('SU M M A RY')).toBe('summary');
    expect(headingOf('E XPE RI E N C E')).toBe('work');
    expect(headingOf('§02 E D U C AT I O N')).toBe('education');
    expect(
      headingOf('§01 C L I N I C A L H I S T O RY · E X P E R I E N C E')
    ).toBe('work');
    expect(headingOf('C H A R T N O T E · S U M M A R Y')).toBe('summary');
    expect(headingOf('S K I L L S & T O O L S')).toBe('skills');
    // Short words in a list, or a styled line naming no section, stay text.
    expect(headingOf('C H A R T N O T E · R E C O R D')).toBeUndefined();
    expect(headingOf('Go, C, R and Lua')).toBeUndefined();
    expect(headingOf('Skills: Go · Rust')).toBeUndefined();
    expect(headingOf('A B C D')).toBeUndefined();
  });
  it('takes no name from a list, a company or a referee', () => {
    const skills = fromText(
      [
        'ada@example.com',
        'SKILLS',
        'ACCOUNT MANAGEMENT',
        'Renewals, Expansion, Executive relationships',
      ].join('\n')
    ).resume as { basics?: { name?: string } };
    expect(skills.basics?.name).toBeUndefined();
    const work = fromText(
      [
        'ada@example.com',
        'EXPERIENCE',
        'Acme Corp',
        'Senior Engineer',
        '2019 - 2021',
        'REFERENCES',
        'Jane Smith',
        'Engineering Manager',
        'jane@example.com',
      ].join('\n')
    ).resume as { basics?: { name?: string } };
    expect(work.basics?.name).toBeUndefined();
  });
  it('takes no name from a certificate, a school, a skill or a company email', () => {
    const name = (lines: string[]) =>
      (fromText(lines.join('\n')).resume as { basics?: { name?: string } })
        .basics?.name;
    expect(
      name([
        'ada@example.com',
        'CERTIFICATIONS',
        'AWS Certified',
        'Solutions Architect',
        'Google Cloud',
        'Professional Cloud Architect',
      ])
    ).toBeUndefined();
    expect(
      name([
        'ada@example.com',
        'SKILLS',
        'Go',
        'Sales Strategy',
        'Lead Generation',
      ])
    ).toBeUndefined();
    expect(
      name([
        'ada@example.com',
        'EDUCATION',
        'BSc Physics',
        'Stanford University',
        'Teaching Assistant',
      ])
    ).toBeUndefined();
    expect(
      name([
        'EXPERIENCE',
        'Pixel Works',
        'Lead Designer',
        'hr@pixelworks.com',
        '2015 - 2018',
        'Shipped the app.',
      ])
    ).toBeUndefined();
    expect(
      name([
        'ada@example.com',
        'EXPERIENCE',
        'Acme Corp',
        'Senior Engineer',
        '2019 - 2021',
        'Referees',
        'Jane Smith',
        'Engineering Manager',
        'jane@example.com',
      ])
    ).toBeUndefined();
  });
  it('reads months and "present" in other languages', () => {
    expect(isoDate('ene 2021')).toBe('2021-01');
    expect(isoDate('fev. de 2021')).toBe('2021-02');
    expect(isoDate('févr. 2021')).toBe('2021-02');
    expect(isoDate('juil. 2020')).toBe('2020-07');
    expect(isoDate('juin 2020')).toBe('2020-06');
    expect(isoDate('März 2018')).toBe('2018-03');
    expect(isoDate('dic 2019')).toBe('2019-12');
    expect(isoDate('out 2019')).toBe('2019-10');
    expect(isoDate('Mai 2019')).toBe('2019-05');
    expect(dates('SeniorFeb 2021 – Present')).toMatchObject({
      before: 'Senior',
      startDate: '2021-02',
    });
    expect(isoDate('Jun 2019')).toBe('2019-06');
    // English words that start like a month elsewhere are not one.
    expect(isoDate('Energy 2019')).toBeUndefined();
    expect(isoDate('Outreach 2019')).toBeUndefined();
    const work = (lines: string[]) =>
      (read(['Experiencia', ...lines]) as { work?: object[] }).work;
    expect(
      work([
        'Senior Account Manager feb 2021 – Actualidad',
        'Alpenstack',
        'Account Executive mar 2018 – ene 2021',
        'SwissDocs',
      ])
    ).toMatchObject([
      {
        position: 'Senior Account Manager',
        name: 'Alpenstack',
        startDate: '2021-02',
      },
      {
        position: 'Account Executive',
        name: 'SwissDocs',
        startDate: '2018-03',
        endDate: '2021-01',
      },
    ]);
    expect(
      work(['Senior Account Manager févr. 2021 – Aujourdʼhui', 'Alpenstack'])
    ).toMatchObject([{ startDate: '2021-02' }]);
  });

  it('joins a date range wrapped onto the next line', () => {
    const got = read([
      'Experience',
      'Senior Account Manager Feb 2021 –',
      'Present',
      'Alpenstack',
      'Account Executive Mar 2018 – Jan',
      '2021',
      'SwissDocs',
    ]) as { work?: object[] };
    expect(got.work).toMatchObject([
      {
        position: 'Senior Account Manager',
        name: 'Alpenstack',
        startDate: '2021-02',
      },
      {
        position: 'Account Executive',
        name: 'SwissDocs',
        startDate: '2018-03',
        endDate: '2021-01',
      },
    ]);
  });

  it('reads a company before its dates and its title under them', () => {
    const got = read([
      'Work Experience',
      'Alpenstack 2021-02 - Present',
      'Senior Account Manager',
      'Data platform for banks.',
      'SwissDocs 2018-03 - 2021-01',
      'Account Executive',
    ]) as { work?: object[] };
    expect(got.work).toMatchObject([
      { position: 'Senior Account Manager', name: 'Alpenstack' },
      { position: 'Account Executive', name: 'SwissDocs' },
    ]);
  });
  it('keeps English words that look like months or "present" as words', () => {
    expect(dates('Engineer, Chicago 2019 – 2021')?.before).toBe(
      'Engineer, Chicago'
    );
    expect(dates('Scout 2019 – 2021')?.before).toBe('Scout');
    expect(dates('Set 2019 – 2020')).toMatchObject({
      before: 'Set',
      startDate: '2019',
    });
    expect(isoDate('Out 2019')).toBeUndefined();
    expect(isoDate('out 2019')).toBe('2019-10');
    expect(isoDate('Mai 2019')).toBe('2019-05');
    expect(dates('SeniorFeb 2021 – Present')).toMatchObject({
      before: 'Senior',
      startDate: '2021-02',
    });
    expect(dates('Acme 2019 – Nu Skin')?.after).not.toBe('Skin');
    expect(unwrapped(['Grew sales 2018 –', '2020 plan done'])).toHaveLength(2);
    expect(unwrapped(['Led the team 2019 –', 'Now hiring'])).toHaveLength(2);
    const work = (
      read([
        'Experience',
        'Chief of Staff 2019 – 2021',
        'Executive Search Partners',
      ]) as { work?: object[] }
    ).work;
    expect(work).toMatchObject([
      { position: 'Chief of Staff', name: 'Executive Search Partners' },
    ]);
  });
  it('reads a city on a line of its own at the top, not a headline', () => {
    const city = (lines: string[]) =>
      (
        fromText(lines.join('\n')).resume as {
          basics?: { location?: { city?: string } };
        }
      ).basics?.location?.city;
    expect(
      city([
        'Noah Fischer',
        'Account Manager',
        'Zurich, CH',
        'noah@example.com',
      ])
    ).toBe('Zurich');
    expect(city(['Noah Fischer', '• Austin, TX • noah@example.com'])).toBe(
      'Austin'
    );
    expect(
      city(['Noah Fischer', 'Zurich, Switzerland / noah@example.com'])
    ).toBe('Zurich');
    expect(
      city(['Noah Fischer', 'Engineer, UK', 'noah@example.com'])
    ).toBeUndefined();
  });
  it('reads skill groups and lists a narrow column wrapped', () => {
    const skills = (lines: string[]) =>
      (read(['SKILLS', ...lines]) as { skills?: object[] }).skills;
    expect(
      skills([
        'Account',
        'management:',
        'Renewals, Expansion, Quarterly business',
        'reviews',
        'Tools: Salesforce, Gainsight',
      ])
    ).toEqual([
      {
        name: 'Account management',
        keywords: ['Renewals', 'Expansion', 'Quarterly business reviews'],
      },
      { name: 'Tools', keywords: ['Salesforce', 'Gainsight'] },
    ]);
    // Lines that only look wrapped stay apart.
    const names = (lines: string[]) =>
      (skills(lines) as { name?: string }[] | undefined)?.map((k) => k.name);
    expect(names(['Python', 'pandas', 'numpy'])).toEqual([
      'Python',
      'pandas',
      'numpy',
    ]);
    expect(names(['Python, Go', 'docker'])).toEqual(['Python', 'Go', 'docker']);
    expect(names(['Python', 'react', 'Go, Rust'])).not.toContain(
      'Python react'
    );
    expect(
      names(['Tools', 'Salesforce · Gainsight', 'Machine Learning · Python'])
    ).toContain('Machine Learning');
    expect(
      skills(['Programming languages:', 'Python', 'Go'])
    ).not.toContainEqual(expect.objectContaining({ keywords: ['Python'] }));
  });
  it('knows education headings split, numbered or combined', () => {
    expect(headingOf('ED UCATION')).toBe('education');
    expect(headingOf('E XPE RI E NCE')).toBe('work');
    expect(headingOf('L A NGUA GE S')).toBe('languages');
    expect(headingOf('0 2 E D U C A T I O N')).toBe('education');
    expect(headingOf('02 T R A I N I N G & E D U C A T I O N')).toBe(
      'education'
    );
    expect(headingOf('Training & Development')).toBeUndefined();
    expect(headingOf('ACME CORP')).toBeUndefined();
  });

  it('reads degrees written several ways', () => {
    const school = (lines: string[]) =>
      (read(['Education', ...lines]) as { education?: object[] }).education;
    const expected = [
      {
        institution: 'University of St. Gallen',
        studyType: 'BA',
        area: 'Business Administration',
      },
    ];
    expect(
      school(['University of St. Gallen', 'BA of Business Administration'])
    ).toMatchObject(expected);
    expect(
      school(['University of St. Gallen', 'BA — Business Administration'])
    ).toMatchObject(expected);
    expect(
      school(['BA Business Administration at University of St. Gallen 2017'])
    ).toMatchObject([{ ...expected[0], endDate: '2017' }]);
    expect(school(['University of Leeds', 'Bachelor of Arts'])).toMatchObject([
      { studyType: 'Bachelor of Arts' },
    ]);
    const honours = school([
      'University of Leeds',
      'Bachelor of Arts — Honours',
    ]);
    expect((honours as { area?: string }[])[0]?.area).toBeUndefined();
    const ta = school(['Teaching Assistant at Stanford University']);
    expect(ta).toMatchObject([{ institution: 'Stanford University' }]);
    expect((ta as { studyType?: string }[])[0]?.studyType).toBeUndefined();
  });
});
