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

  it('marks every section it read as low, so review asks about all of it', () => {
    const { unsure } = fromText('Ada Lovelace\nada@example.com\nSkills\nMaths');
    expect(unsure).toEqual([
      { path: '/basics', confidence: 'low' },
      { path: '/skills', confidence: 'low' },
    ]);
  });

  it('reads nothing from text with no name, email, job or school', () => {
    expect(resume(['just a few words', 'and another line of them'])).toEqual(
      {}
    );
  });
});
