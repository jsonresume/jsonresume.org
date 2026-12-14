import { describe, expect, it } from 'vitest';
import { jobPosting, type PostingInput } from './structuredData';

const job: PostingInput = {
  id: 46000001,
  title: 'Senior Backend Engineer',
  company: 'Acme',
  location: 'Berlin, DE',
  remote: 'remote_region',
  remoteRegions: ['DE', 'Canada', 'GMT-8 to GMT+2'],
  countryCode: 'DE',
  applicantCountries: ['DE', 'CA'],
  employmentType: 'full_time',
  salary: '$120k–$160k + equity',
  salaryMin: 120000,
  salaryMax: 160000,
  postedAt: '2026-12-01T10:00:00.000Z',
  post: ['Acme | Berlin | Remote (EU)', 'We use <Go> & Postgres.'],
  closed: false,
};

describe('jobPosting', () => {
  it('describes an open job with what Google asks for', () => {
    expect(jobPosting(job)).toMatchObject({
      '@type': 'JobPosting',
      title: 'Senior Backend Engineer',
      description:
        '<p>Acme | Berlin | Remote (EU)</p><p>We use &lt;Go&gt; &amp; Postgres.</p>',
      datePosted: '2026-12-01T10:00:00.000Z',
      validThrough: '2027-02-01T10:00:00.000Z',
      hiringOrganization: { '@type': 'Organization', name: 'Acme' },
      identifier: { name: 'Hacker News', value: '46000001' },
      url: 'https://jsonresume.org/jobs/46000001',
      jobLocation: {
        address: { addressLocality: 'Berlin, DE', addressCountry: 'DE' },
      },
      jobLocationType: 'TELECOMMUTE',
      applicantLocationRequirements: [
        { '@type': 'Country', name: 'DE' },
        { '@type': 'Country', name: 'CA' },
      ],
      employmentType: 'FULL_TIME',
      baseSalary: {
        currency: 'USD',
        value: { minValue: 120000, maxValue: 160000, unitText: 'YEAR' },
      },
    });
  });

  it('leaves out pay converted from hourly or another currency', () => {
    for (const salary of ['€110k–€150k', '$60–80/hr', '₹45-65 LPA']) {
      expect(jobPosting({ ...job, salary })).not.toHaveProperty('baseSalary');
    }
  });

  it('leaves out what the post does not state', () => {
    const plain = jobPosting({
      ...job,
      remote: 'onsite',
      remoteRegions: [],
      employmentType: 'unspecified',
      salaryMin: null,
      salaryMax: null,
    });
    expect(plain).not.toHaveProperty('jobLocationType');
    expect(plain).not.toHaveProperty('employmentType');
    expect(plain).not.toHaveProperty('baseSalary');
  });

  it('gives none for a closed job, an unnamed company, or no place at all', () => {
    expect(jobPosting({ ...job, closed: true })).toBeUndefined();
    expect(jobPosting({ ...job, company: '' })).toBeUndefined();
    expect(
      jobPosting({
        ...job,
        location: null,
        countryCode: null,
        remote: 'unspecified',
      })
    ).toBeUndefined();
  });

  it('places every posting in a country, as Google requires', () => {
    // Remote anywhere, based nowhere stated: Google can't show it.
    expect(
      jobPosting({
        ...job,
        location: null,
        countryCode: null,
        remote: 'remote_global',
        applicantCountries: [],
      })
    ).toBeUndefined();
    // Remote anywhere from a company in the US: placed by its country.
    const anywhere = jobPosting({
      ...job,
      location: null,
      countryCode: 'US',
      remote: 'remote_global',
      applicantCountries: [],
    });
    expect(anywhere).toMatchObject({
      jobLocation: { address: { addressCountry: 'US' } },
      jobLocationType: 'TELECOMMUTE',
    });
    expect(anywhere).not.toHaveProperty('applicantLocationRequirements');
    // Remote within regions, company's country unknown: the regions place it.
    const regional = jobPosting({ ...job, location: null, countryCode: null });
    expect(regional).not.toHaveProperty('jobLocation');
    expect(regional).toHaveProperty('applicantLocationRequirements');
  });
});
