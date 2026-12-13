// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import type { ExampleResume } from '@repo/domain';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExamplePage } from './ExamplePages';

vi.mock('@repo/posthog/browser', () => ({ track: vi.fn() }));
afterEach(cleanup);

const example: ExampleResume = {
  slug: 'data-engineer',
  role: 'Data Engineer',
  field: 'Technology',
  intro: 'A data engineer resume.',
  tips: ['One.', 'Two.', 'Three.'],
  resume: { basics: { name: 'Tomás Herrera' } },
  jobs: 'data engineer',
};

describe('ExamplePage', () => {
  it('links open jobs for the role and examples in its field', () => {
    render(
      <ExamplePage
        example={example}
        related={[{ slug: 'ai-engineer', role: 'AI Engineer' }]}
      />
    );
    expect(
      screen
        .getByRole('link', { name: 'Open data engineer jobs from Hacker News' })
        .getAttribute('href')
    ).toBe('/jobs?q=data%20engineer');
    const more = screen.getByRole('navigation', {
      name: 'More technology examples',
    });
    expect(more.querySelector('a')?.getAttribute('href')).toBe(
      '/examples/ai-engineer'
    );
  });

  it('leaves both out when there are none', () => {
    const { jobs: _, ...withoutJobs } = example;
    render(<ExamplePage example={withoutJobs} />);
    expect(
      screen.queryByRole('link', { name: /jobs from Hacker News/ })
    ).toBeNull();
    expect(screen.queryByRole('navigation', { name: /examples/ })).toBeNull();
  });
});
