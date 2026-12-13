import { Button, SegmentedControl } from '@jsonresume/ui';
import { useState } from 'react';
import { paths } from '../../links';
import * as s from './exampleThemes.css';
import { exampleThemeViewed } from './tracking';

/**
 * The first four recommended themes (RECOMMENDED_THEMES in
 * @jsonresume/theme-config): ATS-safe and print-tested.
 */
export const EXAMPLE_THEMES = [
  ['pro', 'Pro'],
  ['harvard-classic', 'Harvard Classic'],
  ['jake-technical', 'Jake Technical'],
  ['awesome-professional', 'Awesome Professional'],
] as const;

type Theme = (typeof EXAMPLE_THEMES)[number][0];
const isTheme = (value: string): value is Theme =>
  EXAMPLE_THEMES.some(([slug]) => slug === value);

/**
 * The example as a finished resume, in a theme the visitor can switch.
 * Most who came from a search for "<role> resume example" left within 15
 * seconds having seen it only as text (82 of 106 in four weeks to
 * 2026-12-13), and 5 went on to start one.
 */
export function ExampleThemes({ slug, role }: { slug: string; role: string }) {
  const [theme, setTheme] = useState<Theme>('pro');
  const name = EXAMPLE_THEMES.find(([t]) => t === theme)?.[1] ?? theme;
  return (
    <section className={s.block} aria-labelledby="example-themes">
      <h2 id="example-themes" className={s.heading}>
        See it as a finished resume
      </h2>
      <SegmentedControl
        label="Theme"
        value={theme}
        onValueChange={(value) => {
          if (!isTheme(value)) return;
          setTheme(value);
          exampleThemeViewed(slug, value);
        }}
        options={EXAMPLE_THEMES.map(([value, label]) => ({ value, label }))}
      />
      <div className={s.frameBox}>
        <iframe
          key={theme}
          className={s.frame}
          src={paths.exampleInTheme(slug, theme)}
          title={`The ${role} example in the ${name} theme`}
          loading="lazy"
        />
      </div>
      <div className={s.actions}>
        <Button asChild variant="primary">
          <a href={`${paths.start}?example=${slug}&theme=${theme}`}>
            Start with this example in {name}
          </a>
        </Button>
        <span className={s.note}>
          Or <a href={paths.themes}>browse every theme</a>.
        </span>
      </div>
    </section>
  );
}
