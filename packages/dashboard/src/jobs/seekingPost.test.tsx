import { RegistryProvider } from '@effect/atom-react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Atom, AsyncResult } from 'effect/reactivity';
import { describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import { SeekingPostCard } from './SeekingPostCard';

const track = vi.fn();
vi.mock('@repo/posthog/browser', () => ({
  track: (...args: unknown[]) => track(...args),
}));

const { post } = vi.hoisted(() => ({
  post: {
    text: 'Location: Berlin, Germany\n\nRemote: Yes\n\nWilling to relocate:',
    gaps: ['relocate', 'email'] as const,
    thread: {
      month: '2026-12',
      url: 'https://news.ycombinator.com/item?id=50716605',
    },
  },
}));

vi.mock('@repo/api-client', () => ({
  mySeekingPostAtom: Atom.make(AsyncResult.success(post)),
}));

const violations = async (container: Element) =>
  (
    await axe.run(container, {
      rules: {
        'color-contrast': { enabled: false },
        region: { enabled: false },
      },
    })
  ).violations.map((v) => v.id);

describe('SeekingPostCard', () => {
  it('shows the post to edit and copy, links the thread, and passes axe', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText } });
    const { container } = render(
      <RegistryProvider>
        <SeekingPostCard />
      </RegistryProvider>
    );
    expect(
      screen.getByText(/Fill in whether you’d relocate and an email address/)
    ).toBeInTheDocument();
    const box = screen.getByRole('textbox', { name: 'Your post' });
    expect(box).toHaveValue(post.text);
    expect(track).toHaveBeenCalledWith('seeking_post_shown', { gaps: 2 });

    fireEvent.change(box, { target: { value: `${post.text} No` } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Copy your post/ }));
    });
    expect(writeText).toHaveBeenCalledWith(`${post.text} No`);
    expect(track).toHaveBeenCalledWith('seeking_post_copied', {
      gaps: 2,
      edited: true,
    });

    const thread = screen.getByRole('link', {
      name: 'Open the December 2026 thread',
    });
    expect(thread).toHaveAttribute('href', post.thread.url);
    expect(await violations(container)).toEqual([]);
  });
});
