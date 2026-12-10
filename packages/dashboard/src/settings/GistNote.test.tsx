import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GistNote, SAVED_HERE } from './GistNote';

const sent = vi.hoisted(() => ({
  track: vi.fn(),
  trackLeaving: vi.fn(),
}));
vi.mock('@repo/posthog/browser', () => sent);

afterEach(() => vi.clearAllMocks());

describe('the public gist note in Privacy', () => {
  it('says nothing while nothing is hidden', () => {
    const { container } = render(<GistNote hiding={false} />);
    expect(container).toBeEmptyDOMElement();
    expect(sent.track).not.toHaveBeenCalled();
  });

  it('says the gist still shows hidden details, and links to the switch', () => {
    render(<GistNote hiding />);
    expect(screen.getByText(/anyone can still read it on GitHub/)).toBeTruthy();
    const link = screen.getByRole('link', {
      name: 'keep your resume on jsonresume.org instead',
    });
    expect(link.getAttribute('href')).toBe(SAVED_HERE);
    expect(sent.track).toHaveBeenCalledWith('privacy_gist_note', {
      action: 'shown',
    });
    fireEvent.click(link);
    expect(sent.trackLeaving).toHaveBeenCalledWith('privacy_gist_note', {
      action: 'clicked',
    });
  });
});
