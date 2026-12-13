// @vitest-environment jsdom
import { RECOMMENDED_THEMES, THEME_METADATA } from '@jsonresume/theme-metadata';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXAMPLE_THEMES, ExampleThemes } from './ExampleThemes';

const track = vi.fn();
vi.mock('@repo/posthog/browser', () => ({
  track: (...args: unknown[]) => track(...args),
}));

beforeEach(() => track.mockClear());
afterEach(cleanup);

describe('ExampleThemes', () => {
  it('are the first recommended themes, by their gallery names', () => {
    expect(EXAMPLE_THEMES.map(([slug]) => slug)).toEqual(
      RECOMMENDED_THEMES.slice(0, EXAMPLE_THEMES.length)
    );
    for (const [slug, name] of EXAMPLE_THEMES)
      expect(THEME_METADATA[slug]?.name).toBe(name);
  });

  it('shows the example in Pro, and starts from it in that theme', () => {
    render(<ExampleThemes slug="paralegal" role="Paralegal" />);
    expect(
      screen.getByTitle('The Paralegal example in the Pro theme')
    ).toHaveProperty('src', 'http://localhost:3000/examples/paralegal/in/pro');
    expect(
      screen
        .getByRole('link', { name: 'Start with this example in Pro' })
        .getAttribute('href')
    ).toBe('/start?example=paralegal&theme=pro');
    expect(track).not.toHaveBeenCalled();
  });

  it('switches theme, counting each one picked', () => {
    render(<ExampleThemes slug="paralegal" role="Paralegal" />);
    fireEvent.click(screen.getByRole('radio', { name: 'Harvard Classic' }));
    expect(
      screen.getByTitle('The Paralegal example in the Harvard Classic theme')
    ).toHaveProperty(
      'src',
      'http://localhost:3000/examples/paralegal/in/harvard-classic'
    );
    expect(
      screen
        .getByRole('link', {
          name: 'Start with this example in Harvard Classic',
        })
        .getAttribute('href')
    ).toBe('/start?example=paralegal&theme=harvard-classic');
    expect(track).toHaveBeenCalledWith('example_theme_viewed', {
      example: 'paralegal',
      theme: 'harvard-classic',
    });
  });
});
