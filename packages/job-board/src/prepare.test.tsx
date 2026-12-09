import { render, screen } from '@testing-library/react';
import type { Job } from '@repo/api';
import { pathwaysHref } from '@repo/api/pathways';
import { afterEach, describe, expect, it, vi } from 'vitest';

const signedIn = vi.fn(() => false);
vi.mock('@repo/api-client/hints', () => ({
  useSignedInHint: () => signedIn(),
}));
import { Prepare } from './Prepare';

const job = { id: 50813488, title: 'Engineer', company: 'Acme' } as Job;
const start = (ask: { do: string; job?: string }) =>
  `/start?do=${ask.do}&job=${ask.job}`;
afterEach(() => signedIn.mockReset());

describe('Prepare', () => {
  it('sends a signed-out visitor to bring a resume first', () => {
    signedIn.mockReturnValue(false);
    render(<Prepare job={job} ask={pathwaysHref} start={start} />);
    expect(
      screen.getByText(/Bring your resume, no account needed/)
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Tailor my resume to it' })
    ).toHaveAttribute('href', '/start?do=tailor&job=50813488');
  });

  it('asks Pathways straight away when signed in', () => {
    signedIn.mockReturnValue(true);
    render(<Prepare job={job} ask={pathwaysHref} start={start} />);
    expect(
      screen.getByRole('link', { name: 'Practise the interview' })
    ).toHaveAttribute('href', '/dashboard/pathways?do=interview&job=50813488');
  });
});
