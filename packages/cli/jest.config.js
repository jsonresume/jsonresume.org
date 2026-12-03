const path = require('path');

// jsonresume-theme-even's CommonJS build requires @rbardini/html, which is
// import-only. Node falls back to the theme's ESM build (render-html.js
// loadTheme); Jest can't import ESM in-process, so point it at the
// package's ESM file and let babel compile it.
const evenDist = path.dirname(
  require.resolve('jsonresume-theme-even', { paths: [__dirname] }),
);
const html = path.join(
  evenDist,
  '..',
  '..',
  '@rbardini',
  'html',
  'esm',
  'mod.js',
);

module.exports = {
  maxWorkers: 1, // maintains isTTY, since using a single worker will not cause jest to use child processes to run the tests
  setupFilesAfterEnv: ['jest-extended'],
  roots: ['<rootDir>/lib'],
  moduleNameMapper: { '^@rbardini/html$': html },
  transformIgnorePatterns: [
    '/node_modules/(?!(\\.pnpm/@rbardini\\+html|@rbardini/html))',
  ],
};
