const chalk = require('chalk');

// Strip the `jsonresume-theme-` prefix (and any relative-path noise) so the
// message we show the user matches what they would type with `--theme`.
const shortThemeName = (theme) => {
  if (!theme) {
    return theme;
  }
  const base = theme.replace(/^.*jsonresume-theme-/, '');
  return base.replace(/[/\\].*$/, '');
};

// Error raised when a `--theme` cannot be resolved. Carries the requested
// theme name so the CLI can render an actionable, stack-trace-free message.
class ThemeNotFoundError extends Error {
  constructor(theme) {
    super(`Theme not found: ${theme}`);
    this.name = 'ThemeNotFoundError';
    this.theme = theme;
  }
}

// Build the user-facing, actionable message for a missing theme. A path
// (`--theme ./my-theme`) is a folder, not a package to install; a scoped
// package keeps its full name. Both came out as "Theme '.' not found ...
// npm install jsonresume-theme-." before.
const formatThemeNotFound = (theme) => {
  if (theme && (theme[0] === '.' || theme[0] === '/')) {
    return [
      chalk.red(`No theme found at '${theme}'.`),
      'A local theme is a folder with a package.json (or index.js) that exports render(resume).',
      `Browse themes:  ${chalk.cyan('https://jsonresume.org/themes/')}`,
    ].join('\n');
  }
  if (theme && theme[0] === '@') {
    return [
      chalk.red(`Theme '${theme}' not found.`),
      `Install it:  ${chalk.cyan(`npm install ${theme}`)}`,
      `Browse themes:  ${chalk.cyan('https://jsonresume.org/themes/')}`,
    ].join('\n');
  }
  const short = shortThemeName(theme);
  const pkg = short.startsWith('jsonresume-theme-')
    ? short
    : `jsonresume-theme-${short}`;
  return [
    chalk.red(`Theme '${short}' not found.`),
    `Install it:  ${chalk.cyan(`npm install ${pkg}`)}`,
    `Browse themes:  ${chalk.cyan('https://jsonresume.org/themes/')}`,
  ].join('\n');
};

module.exports = {
  ThemeNotFoundError,
  formatThemeNotFound,
  shortThemeName,
};
