import { Callout } from '@jsonresume/ui';
import { paths } from '../links';
import { SiteLink } from '../SiteLink';

/**
 * "/themes/paper": a theme name this site doesn't have. Searchers arrive
 * with the names of npm themes (paper, short, spartacus: about one a day to
 * 2026-12-17), which the CLI still renders.
 */
export const themeIn = (pathname: string) =>
  /^\/themes\/([a-z0-9][a-z0-9-]{0,60})\/?$/i.exec(pathname)?.[1];

export function LostTheme({ name }: { name: string }) {
  const pkg = `jsonresume-theme-${name}`;
  return (
    <Callout tone="info" title={`No theme called “${name}” here`}>
      <SiteLink href={`${paths.themes}?q=${encodeURIComponent(name)}`}>
        Search the themes for “{name}”
      </SiteLink>
      . If it’s an npm package, <code>{pkg}</code>, the{' '}
      <SiteLink href={paths.cli}>CLI</SiteLink> can export your resume with it:{' '}
      <code>npm install {pkg}</code>, then <code>--theme {name}</code>.
    </Callout>
  );
}
