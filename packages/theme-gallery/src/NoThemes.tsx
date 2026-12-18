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

const labelOf = (key: LooseKey, f: ThemeFilter): string => {
  switch (key) {
    case 'query':
      return `“${f.query}”`;
    case 'style':
      return THEME_STYLES[f.style ?? ''] ?? f.style ?? '';
    case 'layout':
      return THEME_LAYOUTS[f.layout ?? ''] ?? f.layout ?? '';
    case 'color':
      return THEME_COLORS[f.color ?? ''] ?? f.color ?? '';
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
