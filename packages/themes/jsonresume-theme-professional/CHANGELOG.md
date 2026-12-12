# @jsonresume/jsonresume-theme-professional

## 1.0.37

### Patch Changes

- @jsonresume/core@0.4.4

## 1.0.36

### Patch Changes

- 0d2d859: Renders sparse resumes instead of throwing: a resume without `basics.profiles` (e.g. a name only) failed with "Cannot read properties of undefined (reading 'find')", and one without `basics` failed on the page title. Missing or `null` sections are skipped. Full resumes render byte-for-byte the same.

## 1.0.35

### Patch Changes

- @jsonresume/core@0.4.3

## 1.0.34

### Patch Changes

- 9ff9a84: berlin-grid, californian-warm, french-atelier, london-bureau and pacific-horizon show the contact line again (email, phone, website, location, profiles): they passed `ContactInfo` the fields one by one and it reads `basics`. sidebar shows a skill without keywords by its name, and reference an interest without keywords. professional shows the label under the name, and a location without a city.

## 1.0.33

### Patch Changes

- 87b07c8: An education entry without a studyType shows its area instead of "undefined in …", and profile links use the profile's own url when it has one.

## 1.0.32

### Patch Changes

- @jsonresume/core@0.4.2

## 1.0.31

### Patch Changes

- Updated dependencies [601e883]
  - @jsonresume/core@0.4.1

## 1.0.30

### Patch Changes

- e327eb3: Load Latin Modern from https://jsonresume.org/fonts/ (served with CORS), so the theme shows in its own typeface wherever it renders, a PDF or a resume built with resume-cli, and fall back to a serif rather than Courier. Drop the Latin Modern Sans faces it declared but never used.
- Updated dependencies [a6ba9ed]
  - @jsonresume/core@0.4.0

## 1.0.29

### Patch Changes

- 04aae6e: Improve PDF printing with repeating page margins, wrapping for long content, section pagination, and A4/Letter paper selection. Rebuild themes with the shared print fixes.
- Updated dependencies [04aae6e]
  - @jsonresume/core@0.3.8

## 1.0.28

### Patch Changes

- @jsonresume/core@0.3.7

## 1.0.27

### Patch Changes

- @jsonresume/core@0.3.6

## 1.0.26

### Patch Changes

- @jsonresume/core@0.3.5

## 1.0.25

### Patch Changes

- @jsonresume/core@0.3.4

## 1.0.24

### Patch Changes

- Updated dependencies [2fa869c]
  - @jsonresume/core@0.3.3

## 1.0.23

### Patch Changes

- 609b91c: Publish compiled entry points so Node and resume-cli consumers never load raw JSX.

## 1.0.22

### Patch Changes

- Republish: 1.0.21 collided with a previously published version on npm.

## 1.0.21

### Patch Changes

- 304a130: Theme curation wave: full JSON Resume section coverage and SSR fixes.

  - Add missing sections (Interests, Certificates, et al.) across 15+ themes so every registered theme renders all schema sections
  - tokyo-modernist: inline styled-components (fixes webpack resolution SSR crash) — re-enabled in the registry
  - tailwind: fix social-icon SSR crash, add 7 missing sections with missing-data guards — re-enabled in the registry
  - Register previously orphaned desert-modern and elegant-pink themes with metadata
  - @jsonresume/core@0.3.2

## 1.0.20

### Patch Changes

- 965cf57: use @jsonresume/core/ssr renderResumeDocument
- Updated dependencies [ff09f75]
  - @jsonresume/core@0.3.1
