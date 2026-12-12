# jsonresume-theme-product-manager-canvas

## 0.2.18

### Patch Changes

- @jsonresume/core@0.4.4

## 0.2.17

### Patch Changes

- 088d4bf: Render a resume without `basics` (the page title read `basics.name`; 36 published resumes have no `basics`), and, in urban-techno, a profile without a `network` (28 resumes). Full resumes render byte-for-byte the same.

## 0.2.16

### Patch Changes

- @jsonresume/core@0.4.3

## 0.2.15

### Patch Changes

- @jsonresume/core@0.4.2

## 0.2.14

### Patch Changes

- Updated dependencies [601e883]
  - @jsonresume/core@0.4.1

## 0.2.13

### Patch Changes

- 2b3af11: Render inline Markdown (bold, emphasis, code, links) in summaries, descriptions and highlights with the shared renderer from @jsonresume/core (#600).

## 0.2.12

### Patch Changes

- Updated dependencies [a6ba9ed]
  - @jsonresume/core@0.4.0

## 0.2.11

### Patch Changes

- 04aae6e: Improve PDF printing with repeating page margins, wrapping for long content, section pagination, and A4/Letter paper selection. Rebuild themes with the shared print fixes.
- Updated dependencies [04aae6e]
  - @jsonresume/core@0.3.8

## 0.2.10

### Patch Changes

- @jsonresume/core@0.3.7

## 0.2.9

### Patch Changes

- @jsonresume/core@0.3.6

## 0.2.8

### Patch Changes

- @jsonresume/core@0.3.5

## 0.2.7

### Patch Changes

- @jsonresume/core@0.3.4

## 0.2.6

### Patch Changes

- Updated dependencies [2fa869c]
  - @jsonresume/core@0.3.3

## 0.2.5

### Patch Changes

- 609b91c: Publish compiled entry points so Node and resume-cli consumers never load raw JSX.

## 0.2.4

### Patch Changes

- 24555c2: Fix contact info not rendering: ContactInfo was called with unsupported per-field props (`type`/children) and returned null; now uses the supported `basics` prop.
- 304a130: Theme curation wave: full JSON Resume section coverage and SSR fixes.

  - Add missing sections (Interests, Certificates, et al.) across 15+ themes so every registered theme renders all schema sections
  - tokyo-modernist: inline styled-components (fixes webpack resolution SSR crash) — re-enabled in the registry
  - tailwind: fix social-icon SSR crash, add 7 missing sections with missing-data guards — re-enabled in the registry
  - Register previously orphaned desert-modern and elegant-pink themes with metadata
  - @jsonresume/core@0.3.2

## 0.2.3

### Patch Changes

- 229ed4b: use @jsonresume/core/ssr renderResumeDocument
- Updated dependencies [ff09f75]
  - @jsonresume/core@0.3.1

## 0.2.2

### Patch Changes

- Updated dependencies [ff0f85b]
  - @jsonresume/core@0.3.0

## 0.2.1

### Patch Changes

- Updated dependencies [36d1759]
  - @jsonresume/core@0.2.0

## 0.2.0

### Minor Changes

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
