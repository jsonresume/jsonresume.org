import { describe, expect, it } from 'vitest';
import { fromText } from './rules';
import { splitPlace, trailingPlace } from './rulesPlaces';

const COMPANY = /\b(inc|ltd|llc|gmbh|labs)\b/i;
const resume = (lines: string[]) => fromText(lines.join('\n')).resume;

describe('a place at the end of the company line', () => {
  it('takes a country, a city and a state off the company', () => {
    expect(trailingPlace('Acme Corp, USA', COMPANY)).toEqual({
      name: 'Acme Corp',
      location: 'USA',
    });
    expect(trailingPlace('Acme, Berlin, Germany', COMPANY)).toEqual({
      name: 'Acme',
      location: 'Berlin, Germany',
    });
    expect(trailingPlace('Acme, Austin, TX, USA', COMPANY)).toEqual({
      name: 'Acme',
      location: 'Austin, TX, USA',
    });
    expect(trailingPlace('Acme, Remote', COMPANY)).toEqual({
      name: 'Acme',
      location: 'Remote',
    });
    expect(trailingPlace('Tata Consultancy Services, india', COMPANY)).toEqual({
      name: 'Tata Consultancy Services',
      location: 'india',
    });
  });

  it('reads state names, legal suffixes and a place with no company (review)', () => {
    expect(trailingPlace('Acme, Austin, Texas, USA', COMPANY)).toEqual({
      name: 'Acme',
      location: 'Austin, Texas, USA',
    });
    expect(trailingPlace('Acme, New York, USA', COMPANY)).toEqual({
      name: 'Acme',
      location: 'New York, USA',
    });
    // Second review: a company before a state keeps its name ("Austin, TX,
    // USA" alone can't be told from "Acme, TX, USA"), provinces count, and
    // the towns "As" and "Spa" are places.
    expect(trailingPlace('Acme, TX, USA', COMPANY)).toEqual({
      name: 'Acme',
      location: 'TX, USA',
    });
    expect(trailingPlace('Acme, Toronto, ON, Canada', COMPANY)).toEqual({
      name: 'Acme',
      location: 'Toronto, ON, Canada',
    });
    expect(trailingPlace('Acme, Denver, CO, USA', COMPANY)).toEqual({
      name: 'Acme',
      location: 'Denver, CO, USA',
    });
    expect(trailingPlace('Acme, Spa, Belgium', COMPANY)).toEqual({
      name: 'Acme',
      location: 'Spa, Belgium',
    });
    expect(trailingPlace('Acme, AS, Norway', COMPANY)).toEqual({
      name: 'Acme, AS',
      location: 'Norway',
    });
    for (const legal of ['Co.', 'LLP', 'BV', 'SAS', 'Pty'])
      expect(trailingPlace(`Acme, ${legal}, Australia`, COMPANY)).toEqual({
        name: `Acme, ${legal}`,
        location: 'Australia',
      });
    expect(trailingPlace('Acme, U.S', COMPANY)?.location).toBe('U.S');
    expect(trailingPlace('Acme, U.K', COMPANY)?.location).toBe('U.K');
  });

  it('keeps what belongs to the company', () => {
    expect(trailingPlace('Acme, Inc., USA', COMPANY)).toEqual({
      name: 'Acme, Inc.',
      location: 'USA',
    });
    expect(trailingPlace('Acme Labs, UK', COMPANY)).toEqual({
      name: 'Acme Labs',
      location: 'UK',
    });
    // Not a country, or nothing left for the company.
    expect(trailingPlace('Smith, Jones and Partners', COMPANY)).toBeUndefined();
    expect(trailingPlace('Acme, Atlantis', COMPANY)).toBeUndefined();
    expect(trailingPlace('USA', COMPANY)).toBeUndefined();
    expect(trailingPlace(', USA', COMPANY)).toBeUndefined();
    expect(trailingPlace('Berlin, Germany', COMPANY)).toEqual({
      name: 'Berlin',
      location: 'Germany',
    });
  });

  it('reads "Company, Country" lines in a resume as the job\'s place', () => {
    const got = resume([
      'Dana Lee',
      'dana@example.com',
      'Experience',
      'Senior Engineer',
      'Globex Corporation, USA',
      '2019 – Present',
      '• Led the platform team.',
      'Engineer',
      'Initech, Pune, India',
      '2016 – 2019',
      '• Built the billing system.',
    ]);
    expect(got['work']).toMatchObject([
      {
        position: 'Senior Engineer',
        name: 'Globex Corporation',
        location: 'USA',
      },
      { position: 'Engineer', name: 'Initech', location: 'Pune, India' },
    ]);
  });
});

describe('Word template lines', () => {
  it('takes the place after a dash or bar, and only a place', () => {
    const company = /\b(inc)\b/i;
    expect(splitPlace('Initech — Austin, TX', company)).toEqual({
      name: 'Initech',
      location: 'Austin, TX',
    });
    expect(splitPlace('Pixel Agency | Remote', company)).toEqual({
      name: 'Pixel Agency',
      location: 'Remote',
    });
    expect(splitPlace('Acme – Berlin, Germany', company)).toEqual({
      name: 'Acme',
      location: 'Berlin, Germany',
    });
    expect(splitPlace('Acme — Platform Team', company)).toBeUndefined();
    expect(splitPlace('Acme, Inc., NY', company)).toBeUndefined();
  });

  it('reads past icons in front of lines and typed-out dividers', () => {
    expect(
      resume([
        '🎨 Lucas Bennett',
        '✉️ lucas@example.com',
        '---',
        '🧑‍💼 Professional Experience',
        'Lead Designer',
        '📍 Studio8 — Brooklyn, NY',
        '📆 Feb 2021 – Present',
        'Led design sprints',
        '______',
      ])
    ).toEqual({
      basics: { name: 'Lucas Bennett', email: 'lucas@example.com' },
      work: [
        {
          position: 'Lead Designer',
          name: 'Studio8',
          location: 'Brooklyn, NY',
          startDate: '2021-02',
          highlights: ['Led design sprints'],
        },
      ],
    });
  });
});

type Job = { position?: string; highlights?: string[] };
const jobs = (lines: string[]) =>
  (fromText(lines.join('\n')).resume as { work?: Job[] }).work ?? [];

describe('Word template lines: what stays', () => {
  it('keeps bullets and a highlight under its own job', () => {
    for (const bullet of ['▪', '■', '•']) {
      const work = jobs([
        'Experience',
        'Senior Engineer',
        'Acme — Berlin, Germany',
        'Jan 2019 – Dec 2020',
        `${bullet} Lead the engineering team`,
        'Globex Ltd',
        'Mar 2021 – Present',
      ]);
      expect(work[0]?.highlights).toEqual(['Lead the engineering team']);
      expect(work[1]?.position).not.toBe('Lead the engineering team');
    }
  });

  it('reads a sentence above "Company — City" as a highlight, not a title', () => {
    const work = jobs([
      'Experience',
      'Acme — Berlin, Germany',
      'Jan 2019 – Dec 2020',
      'Lead the engineering team',
      'Globex — Austin, TX',
      'Mar 2021 – Present',
    ]);
    expect(work[0]?.highlights).toEqual(['Lead the engineering team']);
    expect(work[1]?.position).not.toBe('Lead the engineering team');
  });

  it('takes real titles above "Company — City", however written', () => {
    for (const title of [
      'iOS Developer',
      'Senior software engineer',
      'Product manager',
      'VP, Sales',
    ]) {
      const work = jobs([
        'Experience',
        'Engineer',
        'Globex Ltd',
        '2015 – 2018',
        'Shipped things',
        title,
        'Acme — Berlin, Germany',
        'Jan 2019 – Dec 2020',
      ]);
      expect(work[1]).toMatchObject({
        position: title,
        name: 'Acme',
        location: 'Berlin, Germany',
      });
      expect(work[0]?.highlights).toEqual(['Shipped things']);
    }
  });

  it('keeps a sentence ending in a title word as a highlight', () => {
    const work = jobs([
      'Experience',
      'Acme — Berlin, Germany',
      'Jan 2019 – Dec 2020',
      'Worked with the design manager',
      'Globex — Austin, TX',
      'Mar 2021 – Present',
    ]);
    expect(work[0]?.highlights).toEqual(['Worked with the design manager']);
  });

  it('keeps a wrapped line ending in a title word in its highlight', () => {
    for (const [first, wrapped] of [
      ['Partnered with the product manager', undefined],
      ['• Migrated the data to a', 'new product manager'],
    ]) {
      const work = jobs([
        'Experience',
        'Acme — Berlin, Germany',
        'Jan 2019 – Dec 2020',
        first ?? '',
        ...(wrapped ? [wrapped] : []),
        'Globex — Austin, TX',
        'Mar 2021 – Present',
      ]);
      expect(work.map((j) => j.position)).not.toContain(
        'Partnered with the product manager'
      );
      expect(work.map((j) => j.position)).not.toContain('new product manager');
    }
  });

  it('reads a degree past its list mark', () => {
    for (const mark of ['▶', '✔', '•']) {
      const { resume: r } = fromText(
        [
          'Education',
          `${mark} B.S. in Accounting`,
          'University of Illinois, 2015',
        ].join('\n')
      );
      expect(r).toMatchObject({
        education: [{ studyType: 'B.S.', area: 'Accounting' }],
      });
    }
  });

  it('keeps a © line’s sign', () => {
    expect(
      jobs(['Experience', 'Engineer, Acme', '2019 – 2020', '© 2020 Acme'])[0]
        ?.highlights
    ).toEqual(['© 2020 Acme']);
  });
});
