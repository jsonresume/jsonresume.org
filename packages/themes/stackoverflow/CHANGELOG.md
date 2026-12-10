# Changelog

## 2.1.5

### Patch Changes

- 4b15d80: Printing keeps short entries (projects, volunteering, education, awards, publications, certificates) whole, so a project's name and dates no longer end one page with its text on the next.

## 2.1.4

### Patch Changes

- b634bd0: Update i18next to 26 and react-i18next to 17 (security advisories), and drop i18next-http-backend and i18next-browser-languagedetector, which the theme never used.

## 2.1.3

### Patch Changes

- 718690c: Add missing JSON Resume sections (certificates/volunteer/publications); visual and crash fixes.

  Publishes the wave 5-7 theme improvements that currently exist only in git (refs #275). The
  published npm versions are stale: most themes never rendered certificates/volunteer/publications,
  and all carried the `@resume/core` import (renamed to `@jsonresume/core`) plus the Date-shadow
  rendering crash.

  Minor (gained rendered sections via the "render missing sections" batches #363-#366 and the
  operations-precision a11y/markdown work): all themes listed above as `minor` now render the
  previously-missing certificates/volunteer/publications (and related) sections.

  Patch (no new sections; visual, crash and dependency-rename fixes only):

  - consultant-polished: stop crash when certificates/publications present (#359).
  - tokyo-modernist: exports/CI fixes; styled-components moved to dependencies.
  - @jsonresume/theme-stackoverflow: consistent date formatting (#259) + a11y fixes (the
    Yarn-Berry lockfile removal did not change source and does not drive this bump).
  - community-garden, desert-modern, elegant-pink: `@resume/core` -> `@jsonresume/core` import
    fix and visual polish; sections were already rendered.

  Excludes `@jsonresume/jsonresume-theme-professional` (already current on npm) and the private
  themes (claude, creative-confidence, flat, tailwind).

## 2.1.2

### Patch Changes

- f18f64c: Add missing emptyspace in positions for print outs.

## 2.1.1

### Patch Changes

- b20e0e3: A release to test the publication automation.

## [2.1.0](https://github.com/levino/jsonresume-theme-stackoverflow-react/compare/v2.0.5...v2.1.0) (2023-06-09)

### Features

- support keywords for work experience entries ([fa44d82](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/fa44d82fd9f53cd29b75229aa8a6725a275d3233)), closes [#19](https://github.com/levino/jsonresume-theme-stackoverflow-react/issues/19)

### Bug Fixes

- **docs:** link to example deployment ([4177a4e](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/4177a4e0c20c0b4e701cc8fdae1089fac3c33ec1))
- remove trailing curly bracket in html title ([7cca95e](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/7cca95e8daf146bda2c3d0f948e7b50b45563a82))

## [2.0.5](https://github.com/levino/jsonresume-theme-stackoverflow-react/compare/v1.0.0...v2.0.5) (2023-05-02)

### Bug Fixes

- release script ([a2d3f00](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/a2d3f00974a67be9b2927cf0978b2566198e2c6e))
- use correct version number ([256a4e7](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/256a4e7db90d948cbfadf45f8f60ce8bb339f61d))

### Miscellaneous Chores

- release 2.0.5 ([0d87363](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/0d873636fe068d6927662961195f49e7749ca282))

## 1.0.0 (2023-05-02)

### Features

- add ci with some basic tests ([2256b1a](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/2256b1a9b464298240b26bce1807822437a5d186))
- add old package as dep to enable reference build ([d10ad98](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/d10ad9813cc97a950710fadda1c7bac9f5cc4b7a))
- convert more sections ([0e77c44](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/0e77c447d5d5235f46c62cc937f456e8a6a244b8))
- fix export for usage with jsonresume-cli ([bdf1e64](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/bdf1e64fe7e211eccd435e71c9d46fc964e465dc))
- i18n ([9782cfb](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/9782cfb1fb843007d071910b9dab65ee5f13f8ea)), closes [#2](https://github.com/levino/jsonresume-theme-stackoverflow-react/issues/2)
- more ci ([6239856](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/62398568a730fa0411f28be86cee50886b57b0aa))
- nearly completely migrated ([f8717b2](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/f8717b29bc6f387546613c39b3d1fe20ba76351c))
- prepare release ([e8a6a70](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/e8a6a70bc3dbc580774b6d2a62c03b4910147025))
- provide proper documentation ([c5ed402](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/c5ed4020ec02b80598a17f802174ba97ffa976c8))
- remove unused files ([126e6aa](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/126e6aa1f53974066d0bc847ac2428ee9fc0df29))
- remove unused files ([ac8bcc1](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/ac8bcc1c10363dc42b9db67068cac555d6af1e21))
- start moving to react ([5cbc829](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/5cbc829c64cf98def641b9045255c04720c52b28))
- update readme ([4cab57f](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/4cab57f186d6c822dcf798f516ce638149dd5d4a))

### Bug Fixes

- add link to handlebars deployment ([734b191](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/734b191f8176aac9b00a0aa71613d5d99e614eae))
- ci ([26283e4](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/26283e4fd80d59733e1e34c1749a289753702ad7))
- design regressions ([f2c783e](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/f2c783ea898a9b1d3ab16a846ea269c06d615cb8))
- fix some regressions from migration to react ([b7efae9](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/b7efae959e5e330155878e675b8c5ce44779830f))
- gpa positioning ([#39](https://github.com/levino/jsonresume-theme-stackoverflow-react/issues/39)) ([bc5ca1e](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/bc5ca1e27e690f022baf4953921c751508e2432f))
- reduce files published to npm ([1b8deb3](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/1b8deb3be7183bf3cf32c11a6ce35599b8607632))
- some minor regressions from migration to react ([bdf1e64](https://github.com/levino/jsonresume-theme-stackoverflow-react/commit/bdf1e64fe7e211eccd435e71c9d46fc964e465dc))
