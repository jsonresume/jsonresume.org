import { Option } from 'effect';
import { describe, expect, it } from 'vitest';
import { readPost } from './index';
import { applyIn } from './apply';
import { annualPay, payInText } from './pay';
import { seniorityOf } from './header';
import { placeIn, placesIn } from './place';
import { remoteOf } from './remote';
import { skillsIn } from './skills';
import { roleInBody } from './title';

const read = (html: string) => Option.getOrThrow(readPost(html));

describe('a post read by rules', () => {
  it('reads the header line, in any order', () => {
    const post = read(
      'Acme Robotics | Senior Backend Engineer | San Francisco, CA | ONSITE | Full-time | $180K–$220K + equity | https://acme.example<p>We build warehouse robots. Our stack is Go, PostgreSQL and Kubernetes.<p>Apply at https://jobs.ashbyhq.com/acme/123'
    );
    expect(post).toMatchObject({
      company: 'Acme Robotics',
      title: 'Senior Backend Engineer',
      city: 'San Francisco',
      region: 'CA',
      countryCode: 'US',
      remote: 'onsite',
      employmentType: 'full_time',
      seniority: 'senior',
      salary: '$180K–$220K + equity',
      salaryMin: 180_000,
      salaryMax: 220_000,
      equity: 'equity',
      apply: 'https://jobs.ashbyhq.com/acme/123',
      responsibilities: [],
      qualifications: [],
    });
    expect(post.skills.map((s) => s.name)).toEqual([
      'Go',
      'PostgreSQL',
      'Kubernetes',
    ]);
    expect(post.summary).toContain('We build warehouse robots.');
  });

  it('finds the role in the text when the header names none', () => {
    const post = read(
      'Widgetly | Berlin, Germany | HYBRID<p>Open roles:<p>- Staff Platform Engineer (Berlin): https://widgetly.example/jobs/1<p>Write to jobs@widgetly.example'
    );
    expect(post.title).toBe('Staff Platform Engineer');
    expect(post.seniority).toBe('staff_plus');
    expect(post.remote).toBe('hybrid');
    expect(post.countryCode).toBe('DE');
  });

  it('gives no one country to offices in several, but reads a city with its state', () => {
    const code = (header: string) =>
      read(`${header}<p>We build things.`).countryCode;
    expect(
      code('Acme | Engineer | San Francisco, New York, Toronto | ONSITE')
    ).toBeNull();
    expect(code('Acme | Engineer | Berlin / NYC | ONSITE')).toBeNull();
    expect(code('Acme | Engineer | Chicago, IL | ONSITE')).toBe('US');
    expect(code('Acme | Engineer | Wilmington, DE | ONSITE')).toBe('US');
    expect(code('Acme | Engineer | Austin, TX & Chicago, IL | ONSITE')).toBe(
      'US'
    );
    expect(code('Acme | Engineer | San Francisco, FT/PT | ONSITE')).toBe('US');
    expect(code('Acme | Engineer | Atlanta, Georgia | ONSITE')).toBe('US');
    expect(code('Acme | Engineer | IL (Chicago) | ONSITE')).toBe('US');
    expect(code('Acme | Engineer | REMOTE (EU)')).toBeNull();
    expect(code('Acme | Engineer | REMOTE (US)')).toBe('US');
  });

  it('names the company from its domain when that is all the header gives', () => {
    expect(read('Lokker.com | Data Scientist | REMOTE (US)').company).toBe(
      'Lokker'
    );
  });

  it('is none for someone looking for work', () => {
    expect(
      Option.isNone(readPost('SEEKING WORK | Remote | Python, React'))
    ).toBe(true);
  });
});

describe('remote work', () => {
  it('reads regions, worldwide and hybrid as the model does', () => {
    expect(remoteOf('Acme | REMOTE (US/Canada) | Full-time')).toMatchObject({
      remote: 'remote_region',
      remoteRegions: ['US', 'CA'],
    });
    expect(remoteOf('Acme | Remote, worldwide').remote).toBe('remote_global');
    expect(remoteOf('Acme | NYC | Hybrid or remote').remote).toBe('hybrid');
    expect(remoteOf('Acme | US Remote').remoteRegions).toEqual(['US']);
    expect(remoteOf('Acme | Remote', '', 'GB')).toMatchObject({
      remote: 'remote_region',
      remoteRegions: ['GB'],
    });
    expect(remoteOf('Acme | London', '', 'GB').remote).toBe('onsite');
  });
});

describe('places', () => {
  it('reads cities, states and countries, and not role words', () => {
    expect(placeIn('Durham, NC')).toEqual({
      city: 'Durham',
      region: 'NC',
      countryCode: 'US',
    });
    expect(placeIn('London UK, on-site')?.city).toBe('London');
    expect(placeIn('New York (Flatiron)')?.countryCode).toBe('US');
    expect(placeIn('Yerevan, Armenia')?.countryCode).toBe('AM');
    expect(placeIn('AI/ML')).toBeUndefined();
  });

  it('reads places in brackets, after "in", and cities the list lacks', () => {
    expect(placeIn('ONSITE (SF)')?.city).toBe('San Francisco');
    expect(placeIn('Remote (EU) / on-site in Bremen, Germany')).toEqual({
      city: 'Bremen',
      region: null,
      countryCode: 'DE',
    });
    expect(placeIn('Utrecht, Hybrid (NL)')?.city).toBe('Utrecht');
    expect(placeIn('HYBRID: Toronto, Canada')?.city).toBe('Toronto');
    expect(placeIn('On-site US, San Francisco')?.city).toBe('San Francisco');
    expect(placeIn('Full-time, Contract')).toBeUndefined();
  });

  it('keeps a company named with its place', () => {
    const post = readPost(
      '<p>Flowstate (London, UK) | Founding Engineer | Onsite</p><p>Email jobs@flowstate.example</p>'
    );
    expect(Option.getOrNull(post)?.company).toBe('Flowstate');
  });

  it('reads Oregon as OR, and OR between cities as or', () => {
    expect(placeIn('Beaverton, OR')).toEqual({
      city: 'Beaverton',
      region: 'OR',
      countryCode: 'US',
    });
    expect(placesIn('Amsterdam OR London').map((p) => p.city)).toEqual([
      'Amsterdam',
      'London',
    ]);
  });

  it('reads a listed place in a segment of roles, never a role as a city', () => {
    const at = (header: string) => {
      const post = read(`<p>Acme | ${header}</p>`);
      return [post.city, post.countryCode, post.remote].join(' ');
    };
    expect(at('Dev | Interns, Zurich, Switzerland')).toBe('Zurich CH onsite');
    expect(at('Dev | Tokyo, Japan (no visa support)')).toBe('Tokyo JP onsite');
    expect(at('Sales (US), Designer | London')).toBe('London GB onsite');
    expect(at('Engineer, Berlin | Designer, London')).toBe('Berlin  onsite');
    expect(at('Engineer (US) | Designer (UK)')).toBe('  unspecified');
    // "(US only)" among roles is where, not an office or a city.
    expect(at('4 roles - Cloud, Firmware (US only)')).toBe(' US unspecified');
  });
});

describe('pay', () => {
  it('as annual US dollars, approximately', () => {
    expect(annualPay('$160–220K')).toEqual({
      salaryMin: 160_000,
      salaryMax: 220_000,
    });
    expect(annualPay('£50k–£100k')).toEqual({
      salaryMin: 63_500,
      salaryMax: 127_000,
    });
    expect(annualPay('up to $100/hr')).toEqual({
      salaryMin: null,
      salaryMax: 200_000,
    });
    expect(annualPay('0.5% equity')).toEqual({
      salaryMin: null,
      salaryMax: null,
    });
    expect(
      payInText('Base pay is $150,000 to $190,000 USD, plus equity.')
    ).toBe('$150,000 to $190,000 USD');
  });
});

describe('skills', () => {
  it('names tools, not kinds of work or common words', () => {
    expect(
      skillsIn(
        'We use Rust, tokio and React. Go to our site; build APIs and full stack features in windows of time.'
      ).map((s) => s.name)
    ).toEqual(['Rust', 'Tokio', 'React']);
  });

  it('reads stacks joined by slashes, and not links, "next" or places', () => {
    const names = skillsIn(
      'Stack: React/TypeScript, Node and Postgres. What comes next is up to you. ' +
        'Offices in Hong Kong. Send your GitHub to jobs@acme.example or see ' +
        'https://github.com/acme/python-tools and acme.io/docker. We use Hugging Face and Claude Code.'
    ).map((s) => s.name);
    expect(names).toEqual(
      expect.arrayContaining(['React', 'TypeScript', 'Node.js', 'PostgreSQL'])
    );
    for (const absent of ['Next.js', 'Kong', 'GitHub', 'Python', 'Docker'])
      expect(names).not.toContain(absent);
    expect(names).toContain('Claude Code');
    expect(names.some((n) => /hugging face/i.test(n))).toBe(true);
    expect(names.some((n) => /^face$/i.test(n))).toBe(false);
  });
});

describe('roles and levels', () => {
  it('reads a role from a list inside a paragraph', () => {
    expect(
      roleInBody([
        'Roles currently available:\n- Senior Full-Stack Engineer | Equity',
      ])
    ).toBe('Senior Full-Stack Engineer');
    expect(
      roleInBody(['>> Staff Platform Engineer | North America (Remote)'])
    ).toBe('Staff Platform Engineer');
    expect(
      roleInBody(['3. Research Engineer - https://example.com/jobs'])
    ).toBe('Research Engineer');
  });

  it('reads who a post is hiring, not a sentence', () => {
    expect(
      roleInBody(['My team is hiring senior engineers to work on it.'])
    ).toBe('Senior Engineer');
    expect(
      roleInBody(['We are hiring for 2 Senior Full Stack Engineers and more.'])
    ).toBe('Senior Full Stack Engineer');
    expect(
      roleInBody(['Hiring at Manager/Director level too.'])
    ).toBeUndefined();
    expect(roleInBody(['We are looking for a lead.'])).toBeUndefined();
  });

  it('reads roles from short lines, "Hiring:" and the header', () => {
    expect(roleInBody(['Software engineer. Insurance space.'])).toBe(
      'Software Engineer'
    );
    expect(roleInBody(['We need an engineer. Apply below.'])).toBeUndefined();
    expect(
      roleInBody(['Clinic Sales & Onboarding Lead | https://example.com'])
    ).toBe('Clinic Sales & Onboarding Lead');
    expect(roleInBody(['Staff SWE, Platform (SF) https://grnh.se/abc'])).toBe(
      'Staff SWE, Platform'
    );
    expect(
      roleInBody(['Hiring: Forward Deployed Engineer with pre-sale experience'])
    ).toBe('Forward Deployed Engineer');
    expect(
      roleInBody(['Duranta is hiring a computer vision engineer and others.'])
    ).toBe('Computer Vision Engineer');
    expect(
      read(
        'Order Editing <> orderediting.com <> Hiring a Senior Software Engineer<p>We build a Shopify app.'
      ).title
    ).toBe('Senior Software Engineer');
  });

  it('reads no sign-off line or company as a role (review of #1204)', () => {
    expect(
      roleInBody([
        'We are hiring senior backend engineers to build payments.',
        'No recruiters.',
      ])
    ).toBe('Senior Backend Engineer');
    expect(
      roleInBody(['We build payments.', 'NO RECRUITERS.'])
    ).toBeUndefined();
    expect(roleInBody(['Hiring Senior Engineers.'])).toBe('Senior Engineer');
    for (const header of [
      'Pylon (YC W23) - B2B support platform | San Francisco | Onsite',
      'Acme (ML infra startup) | NYC | Onsite',
      'Writer | San Francisco | Hybrid',
    ])
      expect(read(`${header}<p>We build software.`).title).toBe('Open roles');
  });

  it('takes the role when it is all the header names', () => {
    expect(
      read(
        'Senior Software Engineer, Frontend | New York, NY (In-Office) | $160k-$210k<p>We are rebuilding our web experience.'
      ).title
    ).toBe('Senior Software Engineer, Frontend');
    expect(
      read('40GRID - Full-time Remote | Senior QA Engineer<p>Our mission is X.')
        .title
    ).toBe('Senior QA Engineer');
    expect(
      read('Open Roles (REMOTE, non US): | Berlin, Germany<p>We build things.')
        .title
    ).toBe('Open roles');
    for (const role of ['Pen Tester', 'Closer / Setter', 'Tech Co-Founder'])
      expect(read(`Acme | ${role} | REMOTE<p>We build.`).title).toBe(role);
  });

  it('takes a level from the header when the role read has none', () => {
    expect(
      seniorityOf('Open roles', '', 'Acme | Multiple Senior Engineers | Remote')
    ).toBe('senior');
    expect(seniorityOf('Open roles', '', 'Acme | Senior living | Remote')).toBe(
      'unspecified'
    );
  });
});

describe('found in review (12-16)', () => {
  it('does not read how a job is worked as a city', () => {
    for (const segment of [
      'Fully Remote, US',
      'Remote Friendly, UK',
      'Contract, UK',
      'Anywhere, US',
      'Visa Sponsorship, UK',
    ])
      expect(placeIn(segment)?.city ?? null).toBeNull();
    expect(placeIn('Utrecht, NL')?.city).toBe('Utrecht');
    expect(placeIn('Bangalore, IN')?.countryCode).toBe('IN');
    expect(placeIn('Remote (IN)')?.countryCode).toBe('IN');
    expect(placeIn('on-site in Bremen, Germany')?.city).toBe('Bremen');
  });

  it('takes a level from role segments only, and intern as a word', () => {
    expect(
      seniorityOf(
        'Software Engineer',
        '',
        'Internet Archive | Software Engineer | SF'
      )
    ).toBe('unspecified');
    expect(
      seniorityOf(
        'Open roles',
        '',
        'Principal Financial | Engineers | Remote (US)'
      )
    ).toBe('unspecified');
    expect(seniorityOf('Summer Interns', '')).toBe('intern');
  });

  it('reads leads as leads and senior product managers as senior', () => {
    expect(seniorityOf('Lead Platform Engineer')).toBe('lead_management');
    expect(seniorityOf('Senior/Lead C++ Engineer')).toBe('lead_management');
    expect(seniorityOf('Senior Engineering Manager')).toBe('lead_management');
    expect(seniorityOf('Engineering Manager (Rails)')).toBe('lead_management');
    expect(seniorityOf('Senior Product Manager')).toBe('senior');
    expect(seniorityOf('Product Manager')).toBe('lead_management');
    expect(seniorityOf('Leading Edge Engineer')).toBe('unspecified');
  });

  it('reads roles from sentences, not sentences as roles', () => {
    expect(
      roleInBody(['We are hiring a Head of Engineering to lead us.'])
    ).toBe('Head of Engineering');
    expect(roleInBody(['We are hiring senior iOS engineers.'])).toBe(
      'Senior iOS Engineer'
    );
    for (const text of [
      'We are hiring fast because every engineer we added paid off.',
      'We are not looking for rockstar developers.',
      'We stopped hiring junior engineers.',
    ])
      expect(roleInBody([text])).toBeUndefined();
  });

  it('reads addresses written to dodge scrapers, and links in brackets', () => {
    expect(applyIn('Email me directly: dhanson [at] apexdp.com')).toBe(
      'dhanson@apexdp.com'
    );
    expect(applyIn('Apply: jobs (at) acme (dot) co (dot) uk')).toBe(
      'jobs@acme.co.uk'
    );
    expect(applyIn('Reach us at webapp @ ross94957.com')).toBe(
      'webapp@ross94957.com'
    );
    expect(applyIn('We build systems (at) scale. Apply on our site.')).toBe(
      null
    );
    expect(applyIn('See our roles (https://spade.com/careers/).')).toBe(
      'https://spade.com/careers/'
    );
  });

  it('prefers an application link to an address in the same sentence', () => {
    expect(
      applyIn('Apply at https://grnh.se/abc123 or email jobs@acme.com.')
    ).toBe('https://grnh.se/abc123');
    expect(applyIn('Senior SWE https://grnh.se/abc123')).toBe(
      'https://grnh.se/abc123'
    );
  });

  it('reads an office or remote as hybrid, and regions in every part', () => {
    expect(remoteOf('Acme | Engineers | NYC or Remote').remote).toBe('hybrid');
    expect(
      remoteOf('Acme | Engineers | ONSITE NYC or REMOTE (US/Can)').remote
    ).toBe('hybrid');
    expect(remoteOf('Acme | Berlin | Remote', '', 'DE').remote).toBe(
      'remote_region'
    );
    expect(remoteOf('Acme | Remote (US or Canada) | Full-time').remote).toBe(
      'remote_region'
    );
    expect(
      remoteOf('Acme | Remote | Data (Remote, Europe) | Product (Remote, US)')
    ).toMatchObject({
      remote: 'remote_region',
      remoteRegions: ['Europe', 'US'],
    });
    expect(
      remoteOf('Acme | US Fully Remote | Engineers').remoteRegions
    ).toEqual(['US']);
    expect(remoteOf('Acme | REMOTE (U.S.) | Engineers').remoteRegions).toEqual([
      'US',
    ]);
    expect(remoteOf('Acme | REMOTE (AUS) | Engineers').remoteRegions).toEqual([
      'AU',
    ]);
    expect(
      remoteOf('Acme | Engineers | REMOTE', 'Director, Platform (remote US): x')
        .remoteRegions
    ).toEqual(['US']);
  });

  it('keeps fixes from the second 12-16 review', () => {
    // Leads: roles only.
    expect(
      seniorityOf('Software Engineer', '', 'Lead Bank | Software Engineer')
    ).toBe('unspecified');
    expect(
      seniorityOf(
        'Backend Engineer',
        '',
        'Acme | Backend Engineer | We lead the market'
      )
    ).toBe('unspecified');
    expect(seniorityOf('Lead Generation Specialist')).toBe('unspecified');
    expect(seniorityOf('Sales Development Rep (Lead Gen)')).toBe('unspecified');
    expect(seniorityOf('Lead SWE')).toBe('lead_management');
    expect(seniorityOf('Customer Success Lead')).toBe('lead_management');
    expect(seniorityOf('Senior/Lead Platform & DevOps Engineer')).toBe(
      'lead_management'
    );
    // Addresses: never a word before a web address.
    expect(applyIn('Apply @ jobs.acme.com/backend')).toBe(null);
    expect(applyIn('Interested? Apply (at) acme.com/careers')).toBe(null);
    expect(applyIn('Come say hi @ acme.io. We are a team of 5.')).toBe(null);
    expect(
      applyIn(
        'Send your CV to hiring@acme.com. Interested? See how we apply ML: https://acme.com/blog/how-we-apply-ml'
      )
    ).toBe('hiring@acme.com');
    expect(
      applyIn(
        'Email hiring@acme.com. Contact us about https://acme.com/docs/role-based-access too.'
      )
    ).toBe('hiring@acme.com');
    // Office or remote: a city, not codes or "w/".
    expect(remoteOf('Acme | Engineer | REMOTE US/CA')).toMatchObject({
      remote: 'remote_region',
      remoteRegions: ['US', 'CA'],
    });
    expect(remoteOf('Acme | Engineer | Remote: NY/NJ/CT').remote).not.toBe(
      'hybrid'
    );
    expect(
      remoteOf('Acme | Engineer | Remote w/ in-person offsites').remote
    ).toBe('remote_global');
    // Regions in the text: the whole list, and only about the job.
    expect(
      remoteOf(
        'Acme | Engineer | Remote',
        'We are fully remote (US or Canada).'
      ).remoteRegions
    ).toEqual(['US', 'CA']);
    expect(
      remoteOf('Acme | Engineer | Remote', 'We are remote, US/EU.')
        .remoteRegions
    ).toEqual(['US', 'EU']);
    expect(
      remoteOf(
        'Acme | Engineer | Remote',
        'Acme builds payroll for remote US teams.'
      ).remote
    ).toBe('remote_global');
    expect(
      remoteOf('Acme | Engineer | Remote', 'Fully remote, U.S. only.')
        .remoteRegions
    ).toEqual(['US']);
  });
});
