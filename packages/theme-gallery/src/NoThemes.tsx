import { Button, EmptyState } from '@jsonresume/ui';
import {
  THEME_COLORS,
  THEME_LAYOUTS,
  THEME_STYLES,
} from '@jsonresume/theme-metadata';
import { useMemo } from 'react';
import {
  type LooseKey,
  type ThemeFilter,
  themeLoosenings,
  themes,
} from './catalog';
import * as s from './gallery.css';
import { loosened } from './tracking';

/** A value's name, from the facet's own entries only (?style=constructor). */
const named = (
  names: Record<string, string>,
  value: string | null | undefined
) =>
  value && Object.hasOwn(names, value) ? names[value] ?? value : value ?? '';

const labelOf = (key: LooseKey, f: ThemeFilter): string => {
  switch (key) {
    case 'query':
      return `“${f.query}”`;
    case 'style':
      return named(THEME_STYLES, f.style);
    case 'layout':
      return named(THEME_LAYOUTS, f.layout);
    case 'color':
      return named(THEME_COLORS, f.color);
  }
};

/**
 * What the gallery says when no theme matches: the filters to take away,
 * one at a time, each with how many themes that brings back.
 */
export function NoThemes({
  filter,
  clear,
}: {
  filter: ThemeFilter;
  clear: Record<LooseKey, () => void>;
}) {
  const ways = useMemo(
    () => themeLoosenings(themes, filter).slice(0, 3),
    [filter]
  );
  return (
    <EmptyState className={s.empty} title="No themes match">
      {ways.length === 0 ? (
        'Try another word, or clear the filters.'
      ) : (
        <>
          Take one filter away:
          <div className={s.loosen}>
            {ways.map(({ key, total }) => (
              <Button
                key={key}
                variant="secondary"
                size="sm"
                onClick={() => {
                  loosened(key, total);
                  clear[key]();
                }}
              >
                Without {labelOf(key, filter)}: {total}{' '}
                {total === 1 ? 'theme' : 'themes'}
              </Button>
            ))}
          </div>
        </>
      )}
    </EmptyState>
  );
}
