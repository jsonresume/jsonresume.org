import { describe, expect, it } from 'vitest';
import { fromText } from './rules';
import { isLinkedInPdf } from './rulesLinkedIn';

/** A LinkedIn "Save to PDF" profile's text, sidebar first, as unpdf reads it. */
const PROFILE = [
  'Contact',
  'jane@example.com',
  '+1 555 010 0199 (Mobile)',
  'www.linkedin.com/in/jane-example-',
  '1a2b3c (LinkedIn)',
  'jane.dev (Personal)',
  'Top Skills',
  'Kubernetes',
  'Go',
  'Distributed Systems',
  'Languages',
  'English (Native or Bilingual)',
  'Spanish (Professional Working Proficiency)',
  'Certifications',
  'AWS Certified Solutions Architect',
  'Honors-Awards',
  'Engineer of the Year',
  'Jane Example',
  'Senior Software Engineer at Acme Cloud | Kubernetes, Go and',
  'platform reliability',
  'San Francisco Bay Area',
  'Summary',
  'I build reliable infrastructure',
  'for developer platforms.',
  'Experience',
  'Acme Cloud',
  'Senior Software Engineer',
  'January 2021 - Present (4 years)',
  'San Francisco, California, United States',
  '• Led the migration of 200 services to Kubernetes',
  'and cut deploy time in half.',
  '• Ran the on-call rotation.',
  'Globex',
  '3 years 2 months',
  'Software Engineer',
  'March 2019 - December 2020 (1 year 10 months)',
  'Remote',
  'Built the billing pipeline in Go',
  'Page 1 of 2',
  'Intern',
  'November 2017 - February 2019 (1 year 4 months)',
  'Initech',
  'Contractor',
  'June 2017 - October 2017 (5 months)',
  'Education',
  'University of California, Berkeley',
  'Bachelor of Science - BS, Computer Science · (2013 - 2017)',
  'Lincoln High School',
  '· (2009 - 2013)',
  'Coursera',
  'Machine Learning',
  'Page 2 of 2',
];

describe('LinkedIn PDF profiles', () => {
  it('reads the sidebar, the main column and every role', () => {
    expect(isLinkedInPdf(PROFILE)).toBe(true);
    const { resume, unsure } = fromText(PROFILE.join('\n'));
    expect(resume).toEqual({
      basics: {
        name: 'Jane Example',
        label:
          'Senior Software Engineer at Acme Cloud | Kubernetes, Go and platform reliability',
        location: { city: 'San Francisco Bay Area' },
        summary: 'I build reliable infrastructure for developer platforms.',
        email: 'jane@example.com',
        phone: '+1 555 010 0199',
        url: undefined,
        profiles: [
          {
            network: 'LinkedIn',
            url: 'https://www.linkedin.com/in/jane-example-1a2b3c',
          },
        ],
      },
      work: [
        {
          name: 'Acme Cloud',
          position: 'Senior Software Engineer',
          location: 'San Francisco, California, United States',
          startDate: '2021-01',
          highlights: [
            'Led the migration of 200 services to Kubernetes and cut deploy time in half.',
            'Ran the on-call rotation.',
          ],
        },
        {
          name: 'Globex',
          position: 'Software Engineer',
          location: 'Remote',
          startDate: '2019-03',
          endDate: '2020-12',
          summary: 'Built the billing pipeline in Go',
        },
        {
          name: 'Globex',
          position: 'Intern',
          startDate: '2017-11',
          endDate: '2019-02',
        },
        {
          name: 'Initech',
          position: 'Contractor',
          startDate: '2017-06',
          endDate: '2017-10',
        },
      ],
      education: [
        {
          institution: 'University of California, Berkeley',
          studyType: 'Bachelor of Science',
          area: 'Computer Science',
          startDate: '2013',
          endDate: '2017',
        },
        {
          institution: 'Lincoln High School',
          startDate: '2009',
          endDate: '2013',
        },
        { institution: 'Coursera', area: 'Machine Learning' },
      ],
      skills: [
        { name: 'Kubernetes' },
        { name: 'Go' },
        { name: 'Distributed Systems' },
      ],
      languages: [
        { language: 'English', fluency: 'Native or Bilingual' },
        { language: 'Spanish', fluency: 'Professional Working Proficiency' },
      ],
      certificates: [{ name: 'AWS Certified Solutions Architect' }],
      awards: [{ title: 'Engineer of the Year' }],
    });
    expect(unsure.map((u) => u.path)).toContain('/basics/name');
  });

  it('reads a profile without a location or summary', () => {
    const { resume } = fromText(
      [
        'Contact',
        'www.linkedin.com/in/sam-example (LinkedIn)',
        'Sam Example',
        'Product Designer',
        'Experience',
        'Studio Nine',
        'Product Designer',
        'May 2022 - Present (2 years 8 months)',
        'Designed the booking flow.',
      ].join('\n')
    );
    expect(resume).toMatchObject({
      basics: { name: 'Sam Example', label: 'Product Designer' },
      work: [
        {
          name: 'Studio Nine',
          position: 'Product Designer',
          startDate: '2022-05',
          summary: 'Designed the booking flow.',
        },
      ],
    });
  });

  it('leaves other text starting with Contact to the general rules', () => {
    const text = ['Contact', 'ada@example.com', 'Experience'];
    expect(isLinkedInPdf(text)).toBe(false);
    const { resume } = fromText(
      [
        'Contact',
        'www.linkedin.com/in/ada (LinkedIn)',
        'not a name here',
        'Experience',
      ].join('\n')
    );
    expect(resume).not.toHaveProperty('certificates');
  });

  const profile = (head: string[], experience: string[]) =>
    fromText(
      [
        'Contact',
        'www.linkedin.com/in/jane-example-1a2b (LinkedIn)',
        ...head,
        'Experience',
        ...experience,
      ].join('\n')
    ).resume;

  it('finds the name by the profile link, not a wrapped headline or a certificate', () => {
    expect(
      profile(
        [
          'Certifications',
          'Jordan Lee',
          'Jane Example',
          'Staff Engineer',
          'Cloud Platform Team',
          'Berlin, Germany',
        ],
        ['Acme', 'Staff Engineer', 'January 2021 - Present (4 years)']
      )
    ).toMatchObject({
      basics: {
        name: 'Jane Example',
        label: 'Staff Engineer Cloud Platform Team',
      },
      certificates: [{ name: 'Jordan Lee' }],
    });
  });

  it('keeps a group’s roles under its company, then the next company', () => {
    const resume = profile(
      ['Jane Example', 'Engineer'],
      [
        'Globex',
        '3 years 2 months',
        'Staff Engineer',
        'January 2021 - Present (4 years)',
        'Built things.',
        'Senior Engineer',
        'June 2019 - December 2020 (1 year 7 months)',
        'Berlin, Germany',
        'Engineer',
        'January 2018 - May 2019 (1 year 5 months)',
        'and cut deploy time',
        'Lead',
        'January 2017 - December 2017 (1 year)',
        'eBay',
        'Engineer',
        'June 2015 - December 2016 (1 year 7 months)',
        'Acme Inc.',
        'Intern',
        'June 2014 - August 2014 (3 months)',
      ]
    );
    const work = (resume as { work: Array<Record<string, unknown>> }).work;
    expect(work.map((w) => [w['name'], w['position']])).toEqual([
      ['Globex', 'Staff Engineer'],
      ['Globex', 'Senior Engineer'],
      ['Globex', 'Engineer'],
      ['Globex', 'Lead'],
      ['eBay', 'Engineer'],
      ['Acme Inc.', 'Intern'],
    ]);
    expect(work[0]).toMatchObject({ summary: 'Built things.' });
    expect(work[1]).toMatchObject({ location: 'Berlin, Germany' });
  });

  it('prefers the name over a headline or certificate sharing a word with the link', () => {
    const named = (link: string, head: string[]) =>
      (
        fromText(
          ['Contact', link, ...head, 'Experience', 'Acme', 'Engineer']
            .concat(['January 2021 - Present (4 years)'])
            .join('\n')
        ).resume as { basics?: { name?: string } }
      ).basics?.name;
    expect(
      named('www.linkedin.com/in/jane-engineer-1a2b', [
        'Jane Example',
        'Staff Engineer',
      ])
    ).toBe('Jane Example');
    expect(
      named('www.linkedin.com/in/analima-architect-22', [
        'Certifications',
        'Solutions Architect',
        'Ana Lima',
        'Cloud Lead',
        'Lisbon, Portugal',
      ])
    ).toBe('Ana Lima');
  });

  it('leaves a normal resume that starts with Contact and links LinkedIn alone', () => {
    const lines = [
      'Contact',
      'jane@example.com',
      'linkedin.com/in/jane',
      'Jane Example',
      'Software Engineer',
      'Experience',
      'Acme Corp',
      'Senior Engineer',
      'June 2019 - December 2020',
      'Built things.',
    ];
    expect(isLinkedInPdf(lines)).toBe(false);
    expect(fromText(lines.join('\n')).resume).toMatchObject({
      work: [{ startDate: '2019-06', endDate: '2020-12' }],
    });
  });
});
