import {
  RECOMMENDED_THEMES,
  THEME_METADATA,
  THEME_STYLES,
  THEME_LAYOUTS,
  THEME_COLORS,
} from '@jsonresume/theme-metadata';
import { ThemeSummary } from '@repo/domain';
import { Schema } from 'effect';

// Validated where the site is built and rendered; the browser gets checked data.
const decodeThemes = import.meta.env.SSR
  ? Schema.decodeUnknownSync(Schema.Array(ThemeSummary))
  : (input: unknown) => input as ReadonlyArray<ThemeSummary>;

/** Every renderable theme, ordered by actual public-resume adoption. */
export const themes: ReadonlyArray<ThemeSummary> = decodeThemes(
  Object.entries(THEME_METADATA)
    .map(([slug, meta]) => ({ slug, ...meta }))
    .sort(
      (a, b) =>
        b.usage.resumes - a.usage.resumes || a.name.localeCompare(b.name, 'en')
    )
);

export const findTheme = (slug: string): ThemeSummary | undefined =>
  themes.find((theme) => theme.slug === slug);

export interface ThemeFilter {
  /** Free text, matched against name, description, author and tags. */
  query: string;
  /** Only themes with this tag, or every theme when null. */
  tag: string | null;
  style?: string | null;
  layout?: string | null;
  color?: string | null;
  sort?: string | null;
}

export const emptyFilter: ThemeFilter = { query: '', tag: null };

const haystack = (theme: ThemeSummary) =>
  [
    theme.name,
    theme.description,
    theme.author,
    THEME_STYLES[theme.style],
    THEME_LAYOUTS[theme.layout],
    THEME_COLORS[theme.color],
    ...theme.tags,
  ]
    .join(' ')
    .toLowerCase();

/** Themes matching every word of the query and the tag, in catalog order. */
export function filterThemes(
  list: ReadonlyArray<ThemeSummary>,
  { query, tag, style, layout, color, sort }: ThemeFilter
): ReadonlyArray<ThemeSummary> {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const selected = list.filter(
    (theme) =>
      (tag === null || theme.tags.includes(tag)) &&
      (!style || style === 'research-informed' || theme.style === style) &&
      (!layout || theme.layout === layout) &&
      (!color || theme.color === color) &&
      words.every((word) => haystack(theme).includes(word))
  );
  return sortThemes(selected, sort);
}

/** Recommended themes in their own order, then every other theme. */
const recommendedRank = (theme: ThemeSummary) =>
  theme.recommended
    ? RECOMMENDED_THEMES.indexOf(theme.slug)
    : RECOMMENDED_THEMES.length;

type Order = (a: ThemeSummary, b: ThemeSummary) => number;
const byUsage: Order = (a, b) => b.usage.resumes - a.usage.resumes;
const orders: Readonly<Record<string, Order>> = {
  name: () => 0,
  chosen: (a, b) => b.usage.chosen - a.usage.chosen,
  usage: byUsage,
  recommended: (a, b) =>
    recommendedRank(a) - recommendedRank(b) || byUsage(a, b),
};

/**
 * Themes by usage (the default), explicit choices, name, or recommended
 * first: the ATS-safe, print-tested set in its order, then the rest by usage.
 */
export function sortThemes(
  list: ReadonlyArray<ThemeSummary>,
  sort = 'usage' as string | null
) {
  const order = orders[sort ?? 'usage'] ?? byUsage;
  return [...list].sort(
    (a, b) => order(a, b) || a.name.localeCompare(b.name, 'en')
  );
}

export function facetCounts(
  list: ReadonlyArray<ThemeSummary>,
  facet: 'style' | 'layout' | 'color'
) {
  const counts = new Map<string, { count: number; resumes: number }>();
  for (const theme of list) {
    const previous = counts.get(theme[facet]) ?? { count: 0, resumes: 0 };
    counts.set(theme[facet], {
      count: previous.count + 1,
      resumes: previous.resumes + theme.usage.resumes,
    });
  }
  return [...counts]
    .map(([value, stats]) => ({ value, ...stats }))
    .sort(
      (a, b) => b.resumes - a.resumes || a.value.localeCompare(b.value, 'en')
    );
}

export interface TagCount {
  tag: string;
  count: number;
}

/** Tags by how many themes use them, most used first, then A to Z. */
export function tagCounts(list: ReadonlyArray<ThemeSummary>): TagCount[] {
  const counts = new Map<string, number>();
  for (const theme of list) {
    for (const tag of theme.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'en'));
}

/** A gallery filter that can be taken away when nothing matches. */
export type LooseKey = 'query' | 'style' | 'layout' | 'color';

/**
 * When nothing matches: each filter in use whose removal alone brings
 * themes back, with how many, most first. 31 of 488 settled filterings
 * (14 of 136 sessions) found none in the 30 days to 2026-12-18, most a
 * style and a colour no theme has together (Modern and Mono).
 */
export function themeLoosenings(
  list: ReadonlyArray<ThemeSummary>,
  filter: ThemeFilter
): Array<{ key: LooseKey; total: number }> {
  const cleared: Record<LooseKey, ThemeFilter> = {
    query: { ...filter, query: '' },
    style: { ...filter, style: null },
    layout: { ...filter, layout: null },
    color: { ...filter, color: null },
  };
  const inUse = (key: LooseKey) =>
    key === 'query' ? filter.query.trim() !== '' : Boolean(filter[key]);
  return (Object.keys(cleared) as LooseKey[])
    .filter(inUse)
    .map((key) => ({ key, total: filterThemes(list, cleared[key]).length }))
    .filter((l) => l.total > 0)
    .sort((a, b) => b.total - a.total);
}
