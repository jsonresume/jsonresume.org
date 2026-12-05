import { describe, expect, it } from 'vitest';
import { jobPosting, type PostingInput } from './structuredData';

const job: PostingInput = {
  id: 46000001,
  title: 'Senior Backend Engineer',
  company: 'Acme',
  location: 'Berlin, DE',
  remote: 'remote_region',
  remoteRegions: ['EU', 'DE', 'GMT-8 to GMT+2', 'Canada'],
  employmentType: 'full_time',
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
      jobLocation: { address: { addressLocality: 'Berlin, DE' } },
      jobLocationType: 'TELECOMMUTE',
      applicantLocationRequirements: [
        { '@type': 'AdministrativeArea', name: 'EU' },
        { '@type': 'Country', name: 'DE' },
        { '@type': 'AdministrativeArea', name: 'Canada' },
      ],
      employmentType: 'FULL_TIME',
      baseSalary: {
        currency: 'USD',
        value: { minValue: 120000, maxValue: 160000, unitText: 'YEAR' },
      },
    });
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
      jobPosting({ ...job, location: null, remote: 'unspecified' })
    ).toBeUndefined();
  });
});
