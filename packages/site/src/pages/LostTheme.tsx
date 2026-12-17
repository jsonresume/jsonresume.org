import { Callout, Code } from '@jsonresume/ui';
import { paths } from '../links';
import { SiteLink } from '../SiteLink';

/**
 * "/themes/paper": a theme name this site doesn't have. Searchers arrive
 * with the names of npm themes (paper, short, spartacus: about one a day to
 * 2026-12-17), which the CLI still renders. Lowercased (npm names are, and
 * the gallery's slugs) and without the package prefix; "null" and
 * "undefined" are broken links, not names.
 */
export const themeIn = (pathname: string) => {
  const name = /^\/themes\/([a-z0-9][a-z0-9-]{0,60})\/?$/i
    .exec(pathname)?.[1]
    ?.toLowerCase()
    .replace(/^jsonresume-theme-/, '');
  return name && !['null', 'undefined'].includes(name) ? name : undefined;
};

export function LostTheme({ name }: { name: string }) {
  const pkg = `jsonresume-theme-${name}`;
  return (
    <Callout tone="info" title={`No theme called “${name}” here`}>
      <SiteLink href={`${paths.themes}?q=${encodeURIComponent(name)}`}>
        Search the themes for “{name}”
      </SiteLink>
      . If it’s an npm package,{' '}
      <a href={`https://www.npmjs.com/package/${pkg}`}>{pkg}</a>, the{' '}
      <SiteLink href={paths.cli}>CLI</SiteLink> can export your resume with it:{' '}
      <Code>npm install {pkg}</Code>, then <Code>--theme {name}</Code>.
    </Callout>
  );
}
