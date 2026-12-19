import { describe, expect, it } from 'vitest';
import { fromText } from './rules';
import { trailingPlace } from './rulesPlaces';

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
