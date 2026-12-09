import { RegistryProvider } from '@effect/atom-react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { ThemeSummary } from '@repo/domain';
import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  facetCounts,
  filterThemes,
  findTheme,
  sortThemes,
  tagCounts,
  themes,
} from './catalog';
import {
  RECOMMENDED_THEMES,
  THEME_STYLES,
  THEME_LAYOUTS,
  THEME_COLORS,
} from '@jsonresume/theme-metadata';
import { ThemeGallery } from './ThemeGallery';

const links = {
  image: (t: { slug: string }) => `/img/${t.slug}.webp`,
  href: (t: { slug: string }) => `/preview/${t.slug}`,
};

describe('catalog', () => {
  it('decodes every theme and ranks by public-resume usage', () => {
    // Decode explicitly: the module skips decoding outside SSR (jsdom here).
    expect(() =>
      Schema.decodeUnknownSync(Schema.Array(ThemeSummary))(themes)
    ).not.toThrow();
    expect(themes.length).toBeGreaterThan(50);
    expect(themes[0].slug).toBe('elegant');
    expect(themes[0].usage.inherited).toBeGreaterThan(0);
    expect(themes.map((t) => t.usage.resumes)).toEqual(
      themes.map((t) => t.usage.resumes).sort((a, b) => b - a)
    );
    expect(findTheme('kendall')?.name).toBe('Kendall');
  });

  it('gives every theme independent, valid discovery facets', () => {
    for (const theme of themes) {
      expect(Object.hasOwn(THEME_STYLES, theme.style)).toBe(true);
      expect(Object.hasOwn(THEME_LAYOUTS, theme.layout)).toBe(true);
      expect(Object.hasOwn(THEME_COLORS, theme.color)).toBe(true);
      expect(theme.tags).not.toContain('research-informed');
      expect(theme.usage.chosen + theme.usage.inherited).toBe(
        theme.usage.resumes
      );
    }
    expect(
      facetCounts(themes, 'style').reduce((n, row) => n + row.count, 0)
    ).toBe(themes.length);
  });

  it('combines facets and changes sort without mutating the catalogue', () => {
    const selected = filterThemes(themes, {
      query: '',
      tag: null,
      style: 'modern',
      layout: 'left',
      color: 'green',
    });
    expect(selected.map((t) => t.slug)).toContain('macchiato');
    expect(
      selected.every(
        (t) =>
          t.style === 'modern' && t.layout === 'left' && t.color === 'green'
      )
    ).toBe(true);
    const alphabetical = sortThemes(themes, 'name').map((t) => t.name);
    expect(alphabetical).toEqual(
      [...alphabetical].sort((a, b) => a.localeCompare(b, 'en'))
    );
    expect(themes[0].slug).toBe('elegant');
    expect(
      filterThemes(themes, { query: '', tag: null, style: 'research-informed' })
    ).toHaveLength(themes.length);
  });

  it('sorts the recommended themes first, in their order, then by usage', () => {
    const sorted = sortThemes(themes, 'recommended');
    const count = RECOMMENDED_THEMES.length;
    expect(sorted.slice(0, count).map((t) => t.slug)).toEqual([
      ...RECOMMENDED_THEMES,
    ]);
    expect(sorted.slice(0, count).every((t) => t.recommended)).toBe(true);
    const rest = sorted.slice(count);
    expect(rest.some((t) => t.recommended)).toBe(false);
    expect(rest.map((t) => t.usage.resumes)).toEqual(
      rest.map((t) => t.usage.resumes).sort((a, b) => b - a)
    );
    expect(sorted).toHaveLength(themes.length);
  });

  it('matches the visible colour and layout labels in free-text search', () => {
    expect(
      filterThemes(themes, { query: 'black and white', tag: null }).map(
        (t) => t.slug
      )
    ).toContain('harvard-classic');
    expect(
      filterThemes(themes, { query: 'orange', tag: null }).map((t) => t.slug)
    ).toContain('flat');
    expect(
      filterThemes(themes, { query: 'left sidebar', tag: null }).map(
        (t) => t.slug
      )
    ).toContain('executive-slate');
  });

  it('matches every word of the query, and the tag', () => {
    const tag = tagCounts(themes)[0].tag;
    const tagged = filterThemes(themes, { query: '', tag });
    expect(tagged.length).toBe(tagCounts(themes)[0].count);
    expect(tagged.every((t) => t.tags.includes(tag))).toBe(true);
    expect(
      filterThemes(themes, { query: 'desert southwest', tag: null }).map(
        (t) => t.slug
      )
    ).toContain('desert-modern');
    expect(
      filterThemes(themes, { query: 'zzzz-no-such-theme', tag: null })
    ).toEqual([]);
  });
});

describe('ThemeGallery', () => {
  it('shows every theme, then narrows as you search', async () => {
    window.history.replaceState(null, '', '/themes');
    render(
      <RegistryProvider>
        <ThemeGallery {...links} />
      </RegistryProvider>
    );
    const list = screen.getByRole('list', { name: 'Themes' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(themes.length);
    await act(async () => {
      fireEvent.change(screen.getByRole('searchbox'), {
        target: { value: 'desert' },
      });
    });
    const items = within(
      screen.getByRole('list', { name: 'Themes' })
    ).getAllByRole('listitem');
    expect(items.length).toBeLessThan(themes.length);
    expect(screen.getByRole('link', { name: /Desert Modern/ })).toHaveAttribute(
      'href',
      '/preview/desert-modern'
    );
    expect(window.location.search).toBe('?q=desert');
    const style = { tag: 'modern' };
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Modern/ }));
    });
    expect(window.location.search).toBe(`?q=desert&style=${style.tag}`);
  });

  it('offers separate layouts and colours and preserves sort in the URL', async () => {
    window.history.replaceState(null, '', '/themes');
    await act(async () => {
      render(
        <RegistryProvider>
          <ThemeGallery {...links} />
        </RegistryProvider>
      );
    });
    expect(
      screen.queryByRole('button', { name: /research-informed/ })
    ).toBeNull();
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Layout'), {
        target: { value: 'left' },
      });
      fireEvent.change(screen.getByLabelText('Colour'), {
        target: { value: 'green' },
      });
      fireEvent.change(screen.getByLabelText('Sort by'), {
        target: { value: 'name' },
      });
    });
    expect(window.location.search).toContain('layout=left');
    expect(window.location.search).toContain('color=green');
    expect(window.location.search).toContain('sort=name');
    expect(screen.getByRole('link', { name: /Macchiato/ })).toBeInTheDocument();
  });

  it('shows the recommended themes first, marked, until another sort is chosen', async () => {
    window.history.replaceState(null, '', '/themes');
    await act(async () => {
      render(
        <RegistryProvider>
          <ThemeGallery {...links} />
        </RegistryProvider>
      );
    });
    const cards = () =>
      within(screen.getByRole('list', { name: 'Themes' })).getAllByRole('link');
    expect(screen.getByLabelText('Sort by')).toHaveValue('recommended');
    const [first] = RECOMMENDED_THEMES;
    expect(cards()[0]).toHaveAttribute('href', `/preview/${first}`);
    expect(within(cards()[0]).getByText('Recommended')).toBeVisible();
    expect(
      screen.getAllByText('Recommended', { selector: 'span' })
    ).toHaveLength(RECOMMENDED_THEMES.length);
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Sort by'), {
        target: { value: 'usage' },
      });
    });
    expect(window.location.search).toBe('?sort=usage');
    expect(cards()[0]).toHaveAttribute('href', `/preview/${themes[0].slug}`);
  });

  it('reads a shared filter from the URL after the first render', async () => {
    window.history.replaceState(null, '', '/themes?q=kendall');
    await act(async () => {
      render(
        <RegistryProvider>
          <ThemeGallery {...links} />
        </RegistryProvider>
      );
    });
    expect(
      within(screen.getByRole('list', { name: 'Themes' })).getAllByRole(
        'listitem'
      )
    ).toHaveLength(
      filterThemes(themes, { query: 'kendall', tag: null }).length
    );
  });
});

describe('ThemePreview', () => {
  const renderGallery = async (url = '/themes') => {
    window.history.replaceState(null, '', url);
    await act(async () => {
      render(
        <RegistryProvider>
          <ThemeGallery
            {...links}
            details={(t) => <p>Use {t.name} like this</p>}
          />
        </RegistryProvider>
      );
    });
  };

  const card = (index: number) =>
    within(screen.getByRole('list', { name: 'Themes' })).getAllByRole('link')[
      index
    ];

  it('opens a card in place, flips with the arrow keys and closes', async () => {
    await renderGallery();
    const shown = sortThemes(themes, 'recommended');
    const [first, second] = shown;
    await act(async () => {
      fireEvent.click(card(0));
    });
    const dialog = screen.getByRole('dialog', { name: first.name });
    expect(
      within(dialog).getByText(`Use ${first.name} like this`)
    ).toBeVisible();
    expect(within(dialog).getByTitle(/previewed on a resume/)).toHaveAttribute(
      'src',
      `/preview/${first.slug}`
    );
    expect(window.location.search).toBe(`?theme=${first.slug}`);

    await act(async () => {
      fireEvent.keyDown(dialog, { key: 'ArrowRight' });
    });
    expect(screen.getByRole('dialog', { name: second.name })).toBeVisible();
    await act(async () => {
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowLeft' });
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowLeft' });
    });
    // Wraps from the first theme to the last.
    expect(
      screen.getByRole('dialog', { name: shown[shown.length - 1].name })
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Full page' })).toHaveAttribute(
      'href',
      `/preview/${shown[shown.length - 1].slug}`
    );

    await act(async () => {
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(window.location.search).toBe('');
  });

  it('opens the theme named in the URL, and leaves modified clicks to the link', async () => {
    await renderGallery('/themes?theme=kendall');
    expect(screen.getByRole('dialog', { name: 'Kendall' })).toBeVisible();
    await act(async () => {
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    });
    const link = card(0);
    const click = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      metaKey: true,
    });
    await act(async () => {
      link.dispatchEvent(click);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
