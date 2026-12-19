import { RegistryProvider } from '@effect/atom-react';
import type { Job, JobSummary } from '@repo/api';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import axe from 'axe-core';
import { describe, expect, it, vi } from 'vitest';
import { filterJobs, noFilters } from './filters';
import { postedText, remoteText, salaryText } from './format';
import { CompanyMonths } from './CompanyMonths';
import { CompanyPage } from './CompanyPage';
import { JobBoardPage, threadMonth } from './JobBoardPage';
import { JobPage } from './JobPage';
import { applyHref } from './Linkified';
import { SIGNED_IN_HINT } from '@repo/api/cookies';

const track = vi.fn();
const trackLeaving = vi.fn();
vi.mock('@repo/posthog/browser', () => ({
  track: (...args: unknown[]) => track(...args),
  trackLeaving: (...args: unknown[]) => trackLeaving(...args),
}));

const job = (overrides: Partial<JobSummary> = {}): JobSummary => ({
  id: 1,
  title: 'Backend Engineer',
  company: 'Acme',
  location: 'Berlin, DE',
  remote: 'hybrid',
  remoteRegions: [],
  countryCode: 'DE',
  seniority: 'senior',
  employmentType: 'full_time',
  salary: null,
  salaryMin: null,
  salaryMax: null,
  skills: ['Go', 'PostgreSQL'],
  postedAt: '2026-10-01T15:00:00Z',
  months: 1,
  ...overrides,
});

const jobs = [
  job({ sectors: ['fintech'] }),
  job({
    id: 2,
    title: 'Rust Engineer',
    company: 'Ferrous',
    remote: 'remote_global',
    skills: ['Rust'],
    salaryMin: 150_000,
    salaryMax: 200_000,
  }),
  job({
    id: 3,
    title: 'Designer',
    company: 'Paperco',
    remote: 'remote_region',
    remoteRegions: ['US'],
    seniority: 'junior',
    skills: ['Figma'],
  }),
];

const violations = async (container: Element) =>
  (
    await axe.run(container, {
      rules: {
        'color-contrast': { enabled: false },
        region: { enabled: false },
      },
    })
  ).violations.map((v) => v.id);

describe('filterJobs', () => {
  it('narrows by words, where, level and pay', () => {
    const ids = (f: Partial<typeof noFilters>) =>
      filterJobs(jobs, { ...noFilters, ...f }).map((j) => j.id);
    expect(ids({ query: 'rust' })).toEqual([2]);
    expect(ids({ query: 'acme go' })).toEqual([1]);
    expect(ids({ where: 'remote' })).toEqual([2, 3]);
    expect(ids({ where: 'anywhere' })).toEqual([2]);
    expect(ids({ where: 'onsite' })).toEqual([1]);
    expect(ids({ seniority: 'junior' })).toEqual([3]);
    expect(ids({ minSalary: 180_000 })).toEqual([2]);
    // Open to people in a country: based there, or remote and open to it.
    expect(ids({ openTo: 'DE' })).toEqual([1, 2]);
    expect(ids({ openTo: 'US' })).toEqual([2, 3]);
    expect(ids({ openTo: 'IN' })).toEqual([2]);
    // By what the company works on; jobs whose facts aren't read are left out.
    expect(ids({ industry: 'fintech' })).toEqual([1]);
    expect(ids({ industry: 'gaming' })).toEqual([]);
    expect(ids({ query: 'us' })).toEqual([3]);
  });

  it('lists whole-word matches before half-typed ones, still finding both', () => {
    const board = [
      job({ id: 10, title: 'Frontend Engineer', skills: ['JavaScript'] }),
      job({ id: 11, title: 'Platform Engineer', skills: ['Java', 'Kafka'] }),
    ];
    const ids = (query: string) =>
      filterJobs(board, { ...noFilters, query }).map((j) => j.id);
    expect(ids('java')).toEqual([11, 10]);
    expect(ids('jav')).toEqual([10, 11]);
  });
});

describe('format', () => {
  it('words pay, place and age', () => {
    expect(salaryText(jobs[1] as JobSummary)).toBe('$150k–$200k');
    expect(salaryText(job({ salary: 'Competitive' }))).toBe('Competitive');
    expect(remoteText(jobs[2] as JobSummary)).toBe('Remote (US)');
    const now = Date.parse('2026-10-04T12:00:00Z');
    expect(postedText('2026-10-04T08:00:00Z', now)).toBe('Today');
    expect(postedText('2026-10-01T08:00:00Z', now)).toBe('3 days ago');
    expect(postedText('2026-09-01T08:00:00Z', now)).toBe('Sep 1');
  });

  it('finds where to apply', () => {
    expect(applyHref('Email jobs@acme.com with a CV')).toBe(
      'mailto:jobs@acme.com'
    );
    expect(applyHref('https://acme.com/jobs.')).toBe('https://acme.com/jobs');
    expect(applyHref('Reply here')).toBe(null);
  });
});

describe('JobBoardPage', () => {
  it('offers the visitor’s country as a filter, until one is picked', async () => {
    track.mockClear();
    render(
      <RegistryProvider>
        <JobBoardPage
          board={{ jobs, thread: null }}
          links={{ job: (id) => `/jobs/${id}`, matches: '/dashboard/jobs' }}
          country="DE"
        />
      </RegistryProvider>
    );
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Only jobs open to people in Germany',
        })
      );
    });
    expect(track).toHaveBeenCalledWith('jobs_board_action', {
      action: 'country-hint',
      country: 'DE',
    });
    expect(screen.getByText('Open to Germany')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Only jobs open to people in/ })
    ).toBeNull(); // The filter lives in the URL: leave it as the other tests expect.
    window.history.replaceState(null, '', '/');
  });

  it('lists jobs, filters them and passes axe', async () => {
    const { container } = render(
      <RegistryProvider>
        <JobBoardPage
          board={{
            jobs,
            thread: { id: 9, title: 'Ask HN: Who is hiring? (October 2026)' },
          }}
          links={{
            job: (id) => `/jobs/${id}`,
            matches: '/dashboard/jobs',
            trends: '/jobs/trends',
            month: (m) => `/jobs/trends/months/${m}`,
          }}
        />
      </RegistryProvider>
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      '3 open roles'
    );
    expect(
      screen.getByRole('link', { name: 'October 2026 in numbers' })
    ).toHaveAttribute('href', '/jobs/trends/months/2026-10');
    expect(screen.getByRole('link', { name: 'Rust Engineer' })).toHaveAttribute(
      'href',
      '/jobs/2'
    );
    // Cleared before the search: axe can take longer than the 1s the
    // search takes to settle, and the event must not be wiped after it.
    track.mockClear();
    trackLeaving.mockClear();
    await act(async () => {
      fireEvent.change(screen.getByRole('searchbox'), {
        target: { value: 'figma' },
      });
    });
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    ).toEqual(['Designer']);
    expect(await violations(container)).toEqual([]);

    // The search, once settled (never its words), and the job opened.
    await act(() => new Promise((done) => setTimeout(done, 1100)));
    fireEvent.click(screen.getByRole('link', { name: 'Designer' }));
    expect(track.mock.calls).toEqual([
      [
        'jobs_filtered',
        {
          searched: true,
          where: null,
          seniority: null,
          minSalary: null,
          openTo: null,
          industry: null,
          results: 1,
        },
      ],
    ]);
    // The link leaves the page, so its event goes by beacon.
    expect(trackLeaving.mock.calls).toEqual([
      [
        'jobs_board_action',
        { action: 'open-job', position: 1, filtered: true },
      ],
    ]);
  });
});

describe('threadMonth', () => {
  it('reads the month from the thread title', () => {
    expect(threadMonth('Ask HN: Who is hiring? (December 2026)')).toBe(
      '2026-12'
    );
    expect(threadMonth('Ask HN: Who is hiring? (Smarch 2026)')).toBeNull();
    expect(threadMonth('Ask HN: Who is hiring?')).toBeNull();
  });
});

describe('ranking against a resume', () => {
  const page = () =>
    render(
      <RegistryProvider>
        <JobBoardPage
          board={{ jobs, thread: null }}
          links={{ job: (id) => `/jobs/${id}`, matches: '/dashboard/jobs' }}
        />
      </RegistryProvider>
    );
  const rank = () =>
    screen.getByRole('link', { name: 'Rank them against my resume' });

  it('signs a visitor up on the way, and goes straight there once signed in', () => {
    track.mockClear();
    const { unmount } = page();
    expect(rank()).toHaveAttribute('href', '/signup?next=%2Fdashboard%2Fjobs');
    rank().addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(rank());
    expect(trackLeaving).toHaveBeenCalledWith('jobs_board_action', {
      action: 'rank',
      signedIn: false,
    });
    unmount();
    document.cookie = `${SIGNED_IN_HINT}=1`;
    page();
    expect(rank()).toHaveAttribute('href', '/dashboard/jobs');
    document.cookie = `${SIGNED_IN_HINT}=; max-age=0`;
  });
});

const fullJob = (): Job => ({
  ...job(),
  summary: 'Acme builds rockets.',
  timezones: null,
  visa: 'yes',
  equity: null,
  skillDetails: [
    { name: 'Go', keywords: ['gRPC', 'go'] },
    { name: 'React', keywords: ['React'] },
  ],
  responsibilities: ['Build APIs'],
  qualifications: ['5 years of Go'],
  apply: 'jobs@acme.com',
  post: ['Acme | Berlin | Hybrid', 'Apply: https://acme.com/jobs'],
  author: 'acme',
  closed: true,
  companySlug: 'acme',
  countryCode: 'US',
  applicantCountries: [],
  similar: [
    job({
      id: 7,
      title: 'Platform Engineer',
      company: 'Beta',
      location: null,
      remote: 'remote_global',
    }),
  ],
});

describe('JobPage', () => {
  it('shows the role and the original post, and passes axe', async () => {
    const full = fullJob();
    const { container } = render(
      <JobPage
        job={full}
        boardHref="/jobs"
        ask={(a) => `/ask?do=${a.do}&job=${a.job ?? ''}`}
        skillHref={(skill) => (skill === 'Go' ? '/jobs/trends/go' : undefined)}
      />
    );
    // A skill with a trend page links to it; one without stays a badge.
    expect(screen.getByRole('link', { name: 'Go' })).toHaveAttribute(
      'href',
      '/jobs/trends/go'
    );
    expect(screen.queryByRole('link', { name: 'React' })).toBeNull();
    expect(
      screen.getByRole('link', { name: 'Write a cover letter' })
    ).toHaveAttribute('href', `/ask?do=cover-letter&job=${full.id}`);
    expect(
      screen.getByRole('link', { name: 'Apply by email' })
    ).toHaveAttribute('href', 'mailto:jobs@acme.com');
    expect(
      screen.getByRole('link', { name: 'https://acme.com/jobs' })
    ).toBeInTheDocument();
    expect(screen.getByText('No longer on the board')).toBeInTheDocument();
    // A keyword that only repeats the skill's name isn't shown again.
    expect(screen.getByText('Go: gRPC')).toBeInTheDocument();
    expect(screen.getByText('React')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: `Other jobs at ${full.company}` })
    ).toHaveAttribute('href', '/jobs/companies/acme');
    expect(
      screen.getByRole('link', { name: 'This job (job.json)' })
    ).toHaveAttribute('href', `/api/jobs/${full.id}/document`);
    expect(
      screen.getByRole('link', { name: 'The company (company.json)' })
    ).toHaveAttribute('href', '/api/companies/acme/document');
    // Similar open jobs at other companies, each a link to its page.
    expect(
      screen.getByRole('link', { name: 'Platform Engineer' })
    ).toHaveAttribute('href', '/jobs/7');
    expect(screen.getByText(/^Beta · /)).toBeInTheDocument();
    expect(await violations(container)).toEqual([]);

    // What visitors do there: the action and whether the post is closed.
    for (const name of [
      'Apply by email',
      'Write a cover letter',
      'This job (job.json)',
      'Go',
      'Platform Engineer',
    ])
      fireEvent.click(screen.getByRole('link', { name }));
    expect(
      trackLeaving.mock.calls.filter(([event]) => event === 'job_page_action')
    ).toEqual([
      ['job_page_action', { action: 'apply', closed: true, via_start: false }],
      [
        'job_page_action',
        { action: 'cover-letter', closed: true, via_start: false },
      ],
      [
        'job_page_action',
        { action: 'job-json', closed: true, via_start: false },
      ],
      [
        'job_page_action',
        { action: 'skill-trend', closed: true, via_start: false },
      ],
      [
        'job_page_action',
        { action: 'similar', closed: true, via_start: false },
      ],
    ]);
  });

  it('shows no similar jobs section when none is close enough', () => {
    render(<JobPage job={{ ...fullJob(), similar: [] }} boardHref="/jobs" />);
    expect(screen.queryByRole('heading', { name: 'Similar jobs' })).toBeNull();
  });
});

describe('CompanyPage', () => {
  it('shows what the posts state and the open jobs, and passes axe', async () => {
    const { container } = render(
      <CompanyPage
        profile={{
          slug: 'acme',
          company: {
            $schema: 'https://example.com/company-schema.json',
            name: 'Acme',
            url: 'https://www.acme.com',
            remote: 'Full',
            locations: [{ city: 'Berlin', countryCode: 'DE' }],
            technologies: ['Go'],
            meta: {
              canonical: 'https://jsonresume.org/api/companies/acme/document',
              lastModified: '2026-11-03T10:00:00.000Z',
            },
          },
          jobs: [job()],
        }}
        boardHref="/jobs"
        jobHref={(id) => `/jobs/${id}`}
      />
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Acme');
    expect(screen.getByText(/1 open job from/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'acme.com' })).toHaveAttribute(
      'href',
      'https://www.acme.com'
    );
    expect(screen.getByText('Remote')).toBeInTheDocument();
    expect(screen.getByText('Where').nextElementSibling).toHaveTextContent(
      'Berlin, DE'
    );
    expect(
      screen.getByRole('list', { name: 'Jobs at Acme' })
    ).toBeInTheDocument();
    expect(await violations(container)).toEqual([]);
  });

  it('shows past roles when none are open, and passes axe', async () => {
    const { container } = render(
      <CompanyPage
        profile={{
          slug: 'acme',
          company: {
            $schema: 'https://example.com/company-schema.json',
            name: 'Acme',
            meta: {
              canonical: 'https://jsonresume.org/api/companies/acme/document',
              lastModified: '2026-11-03T10:00:00.000Z',
            },
          },
          jobs: [],
          past: [job({ id: 7, postedAt: '2026-08-04T15:00:00Z' })],
          similar: [job({ id: 9, title: 'Platform Engineer' })],
          months: ['2026-08', '2024-03'],
        }}
        boardHref="/jobs"
        jobHref={(id) => `/jobs/${id}`}
        monthHref={(m) =>
          m >= '2025-09' ? `/jobs/trends/months/${m}` : undefined
        }
      />
    );
    expect(
      screen.getByText(
        'Not hiring on Hacker News right now. Last posted in August 2026.'
      )
    ).toBeInTheDocument();
    const past = screen.getByRole('heading', { level: 2, name: 'Past roles' });
    // Open jobs elsewhere like its roles, before the roles it has closed.
    const hiring = screen.getByRole('heading', {
      level: 2,
      name: 'Hiring now in roles like these',
    });
    expect(
      hiring.compareDocumentPosition(past) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Platform Engineer' })
    ).toHaveAttribute('href', '/jobs/9');
    expect(
      screen.getByText('Posted in 2 Hacker News “Who is hiring?” threads:')
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Aug 2026' })).toHaveAttribute(
      'href',
      '/jobs/trends/months/2026-08'
    );
    // No page for a month before the threads were read in full.
    expect(screen.queryByRole('link', { name: 'Mar 2024' })).toBeNull();
    expect(screen.getByText('Mar 2024')).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Past roles at Acme' });
    expect(
      within(list).getByRole('link', { name: /Backend Engineer/ })
    ).toHaveAttribute('href', '/jobs/7');
    expect(await violations(container)).toEqual([]);
  });
});

describe('CompanyMonths', () => {
  it('links the one month a company posted in', () => {
    render(
      <CompanyMonths
        name="Acme"
        months={['2026-10']}
        href={(m) => `/jobs/trends/months/${m}`}
      />
    );
    expect(screen.getByRole('link', { name: 'Oct 2026' })).toHaveAttribute(
      'href',
      '/jobs/trends/months/2026-10'
    );
    expect(screen.queryByRole('list')).toBeNull();
  });
});
