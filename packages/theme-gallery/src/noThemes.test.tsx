import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { filterThemes, themeLoosenings, themes } from './catalog';
import { NoThemes } from './NoThemes';

const track = vi.fn();
vi.mock('@repo/posthog/browser', () => ({
  track: (...args: unknown[]) => track(...args),
  trackLeaving: vi.fn(),
}));

// Modern and Mono: no theme has both (the commonest empty gallery).
const filter = { query: '', tag: null, style: 'modern', color: 'mono' };

describe('when no theme matches', () => {
  it('names each filter whose removal alone brings themes back, most first', () => {
    expect(filterThemes(themes, filter)).toHaveLength(0);
    const ways = themeLoosenings(themes, filter);
    expect(ways.map((w) => w.key).sort()).toEqual(['color', 'style']);
    expect(ways[0]?.total).toBeGreaterThanOrEqual(ways[1]?.total ?? 0);
    expect(
      themeLoosenings(themes, { ...filter, query: 'zzzz-no-such-theme' })
    ).toEqual([]);
  });

  it('offers them, and a click takes that filter away', () => {
    const clear = {
      query: vi.fn(),
      style: vi.fn(),
      layout: vi.fn(),
      color: vi.fn(),
    };
    render(<NoThemes filter={filter} clear={clear} />);
    const modern = screen.getByRole('button', { name: /^Without Modern: / });
    expect(
      screen.getByRole('button', {
        name: /^Without Black and white: \d+ themes?$/,
      })
    ).toBeInTheDocument();
    fireEvent.click(modern);
    expect(clear.style).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('themes_loosened', {
      filter: 'style',
      results: filterThemes(themes, { ...filter, style: null }).length,
    });
  });

  it('names an unknown value as written, never a built-in (review)', () => {
    const clear = {
      query: vi.fn(),
      style: vi.fn(),
      layout: vi.fn(),
      color: vi.fn(),
    };
    render(
      <NoThemes
        filter={{ query: '', tag: null, style: 'constructor' }}
        clear={clear}
      />
    );
    expect(
      screen.getByRole('button', { name: /^Without constructor: \d+ themes$/ })
    ).toBeInTheDocument();
  });
});
