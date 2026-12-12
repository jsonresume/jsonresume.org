# resume-cli

## 3.11.0

### Minor Changes

- b856576: Themes can export `supportsStructuredLocations = true` alongside `render` to receive structured work, education, and volunteer locations in the same form as the profile location. This lets themes localize country names consistently across sections. The CLI continues to format structured entry locations as strings for other themes and emits a deprecation warning on first use of that fallback.

## 3.10.1

### Patch Changes

- Updated dependencies [8055c54]
  - @jsonresume/ats-validator@0.3.1

## 3.10.0

### Minor Changes

- 915d809: The bundled default theme, `jsonresume-theme-even`, is now 0.27.0 (was 0.6.0, from 2020): it shows the photo, location, contact icons and how long each role lasted. The CLI now needs Node.js 20 or newer (the theme's dependencies do; Node 18 reached end of life in April 2025).

## 3.9.6

### Patch Changes

- dde8f75: `resume audit` lists what cost each check its points under the check (e.g. "Multi-column CSS detected …"), instead of only the score.
- 92e84ea: `resume init` with the name or email left blank (or without a terminal) keeps the sample's values instead of writing empty strings, so `resume validate` passes on a fresh resume.json. `resume themes` suggests `--theme even`, the default, rather than the alphabetically first theme.

## 3.9.5

### Patch Changes

- 34f756c: `-theme .` now works like `--theme .` (it was read as `-t heme`), and a theme path that doesn't exist says so instead of suggesting `npm install jsonresume-theme-.`

## 3.9.4

### Patch Changes

- Updated dependencies [e630011]
  - @jsonresume/schema@1.11.0

## 3.9.3

### Patch Changes

- Updated dependencies [a2ef2a1]
  - @jsonresume/schema@1.10.0

## 3.9.2

### Patch Changes

- Updated dependencies [3b8cce8]
  - @jsonresume/schema@1.9.0

## 3.9.1

### Patch Changes

- Updated dependencies [32299c9]
- Updated dependencies [a6ba9ed]
- Updated dependencies [b05f681]
- Updated dependencies [a6277b9]
- Updated dependencies [813e211]
- Updated dependencies [2950fa8]
- Updated dependencies [453ea3e]
  - @jsonresume/schema@1.8.0

## 3.9.0

### Minor Changes

- f7532c3: `resume import <file>` makes resume.json from a PDF, Word .docx, LinkedIn data export .zip or .txt, using jsonresume.org's importer (nothing is saved there). It lists the fields it was less sure of, and won't replace an existing resume.json without `--force`.

## 3.8.4

### Patch Changes

- Updated dependencies [77a952e]
  - @jsonresume/schema@1.7.1

## 3.8.3

### Patch Changes

- Updated dependencies [b16c926]
- Updated dependencies [5351df4]
  - @jsonresume/schema@1.7.0

## 3.8.2

### Patch Changes

- 6748de7: `projects[].summary` is now the preferred field, consistent with `summary` elsewhere; `projects[].description` stays valid as a deprecated alias, and `summary` wins when both are set (#296). `@jsonresume/utils` adds `withProjectSummaries()`, which the registry and resume-cli apply before rendering so themes reading either field show the text.
- Updated dependencies [6748de7]
  - @jsonresume/schema@1.6.0

## 3.8.1

### Patch Changes

- Updated dependencies [117c7bf]
  - @jsonresume/schema@1.5.0

## 3.8.0

### Minor Changes

- 57b78d5: Read `.jsonc` resumes (comments and trailing commas), e.g. `resume export resume.html --resume resume.jsonc`. Comments are dropped on read; the data is the same as the equivalent JSON.
- 52c3941: - `export`, `serve` and `audit` find the themes bundled with the CLI on global and `npx` installs
  - ESM-only themes load (including current `jsonresume-theme-even`, whose CommonJS build can't be required)
  - Scoped theme packages (`--theme @scope/jsonresume-theme-name`) are no longer mangled and are listed by `resume themes`
  - The default theme is now `even`; `elegant` crashes on resumes without optional sections. Pass `--theme elegant` to keep using it
  - `init` without a TTY writes the resume (or refuses to overwrite one) instead of exiting silently
  - PDF launch failures suggest `RESUME_PUPPETEER_NO_SANDBOX=1`, which is now documented

### Patch Changes

- 5a2b1a3: - `@jsonresume/utils`: `withStringLocations(resume)` formats structured `location` objects on work, volunteer and education entries as display strings, for themes written for string locations (#323)
  - `resume-cli`: applies the same conversion before rendering a theme, so structured entry locations never print as `[object Object]`
- Updated dependencies [f14aaac]
- Updated dependencies [640a5eb]
- Updated dependencies [8f377a4]
- Updated dependencies [788cab8]
- Updated dependencies [135a859]
- Updated dependencies [135a859]
- Updated dependencies [34ac806]
  - @jsonresume/schema@1.4.0

## 3.7.3

### Patch Changes

- 523e191: Load directory-based resumes through Quaff 5's ESM API and refresh the live-reload dependency.

## 3.7.2

### Patch Changes

- 0d81a91: Fix theme-resolution edge cases from the Wave 16 bug-hunt (#416): the `jsonresume-theme-` prefix fallback guard in renderHTML tested the wrong variable (so it ran unconditionally, even for scoped specifiers); `resume serve` printed a leftover debug object on every rebuild; and PDF export resolved themes with its own `cwd/node_modules/<theme>/index.js` lookup, so hoisted installs or themes with a non-`index.js` entry point could render HTML fine but spuriously fail PDF export. Theme resolution is now shared between the HTML and PDF paths.
- fb57055: Remove unused dependencies flagged by knip (`async` from resume-cli, `@ai-sdk/anthropic` from @jsonresume/jobs). No runtime behavior change; slims the install footprint.
- Updated dependencies [d8ebc8c]
  - @jsonresume/schema@1.3.1

## 3.7.1

### Patch Changes

- Updated dependencies [fa27450]
  - @jsonresume/ats-validator@0.3.0

## 3.7.0

### Minor Changes

- 3b4cb5e: Add a `resume audit [fileName]` command that scores a resume for ATS (Applicant
  Tracking System) friendliness. It renders the resume to HTML with a theme
  (default `even`), runs `@jsonresume/ats-validator` against the markup, and prints
  an advisory report: an overall score and letter grade, a per-check pass/fail
  breakdown, and recommendations. The audit is advisory — a successful audit
  always exits `0`; only an unreadable resume or unrenderable theme exits non-zero
  (reusing the existing friendly-error path). This is the first user-facing entry
  point for `@jsonresume/ats-validator`.

### Patch Changes

- Updated dependencies [0e497de]
  - @jsonresume/schema@1.3.0

## 3.6.1

### Patch Changes

- 716438a: `validate` and `export` now print a friendly, stack-trace-free error and exit
  non-zero when the resume file is missing, unreadable, or contains malformed
  JSON/YAML (and when a custom `--schema` fails to load), instead of crashing
  with an unhandled-rejection Node-internal stack trace.

## 3.6.0

### Minor Changes

- 99c2e70: Add a `resume themes` command that lists the JSON Resume themes installed in
  `node_modules` (project and global), printing the slug to pass to `--theme`
  plus a usage example and the gallery link. Discovery is local and
  network-free, so you no longer have to know a theme slug ahead of time.

## 3.5.0

### Minor Changes

- e4acade: `resume validate` now reports precise, actionable results. On failure each
  problem is shown with its JSON path (e.g. `work[0].startDate`), the failing
  rule, the offending value, and a one-line fix hint. On success it prints an OK
  summary with the candidate name and a count of each populated section. The
  classic `data/...` phrasing and the non-zero exit code on invalid input are
  preserved; raw Ajv errors are exposed on the thrown error for machine-readable
  callers.

## 3.4.0

### Minor Changes

- 3bbe2bd: Add `markdown` and `text` export formats to `resume export` (no theme required). Render the resume as clean Markdown (`.md` / `--format markdown`) or readable plain text (`.txt` / `--format text`), covering every JSON Resume section. Reuses the capability of the archived resume-to-markdown / resume-to-text projects inside the maintained CLI.

## 3.3.0

### Minor Changes

- b0ccf9b: Friendlier theme-not-found errors and clearer `validate` output.

  - `export` and `serve` now print an actionable message when a `--theme` is not installed (e.g. `Theme 'X' not found. Install it: npm install jsonresume-theme-X`) and a link to the themes gallery, instead of a raw stack trace. `export` exits with a non-zero code on failure.
  - `validate` now prints a concise `✓ <file> is valid` line on success while keeping the per-field error list on failure.
  - `--help` documents the `--theme` option and points to https://jsonresume.org/themes/.

## 3.2.0

### Minor Changes

- 07c0f0e: Validation now uses Ajv with JSON Schema draft-07 (@jsonresume/schema 1.2.x); error output format updated.
