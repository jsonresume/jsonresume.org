# @repo/resume-import

Turns a resume someone already has into JSON Resume, server side, for the
import-first onboarding (PRD-GROWTH IMP-1, IMP-2, IMP-5). Nothing is saved
to an account: the result goes to a review screen, and the person saves it.

- **Inputs** (`detect`, by the file's bytes, never its name): PDF (text via
  `unpdf`, PDF.js, put in reading order by where it sits, `pdfLayout.ts`:
  lines in the order drawn, a sidebar before the main column), Word `.docx` (`mammoth`, with its line
  breaks kept as lines, `docxBreaks.ts`, and headers, footers and text
  boxes added, `docxParts.ts`), a LinkedIn data export `.zip`
  (its CSVs, read with `fflate`), and plain text. Old `.doc` files, images
  and other zips are refused with a message saying what to do instead. At
  most 5 MB (`IMPORT_MAX_BYTES` in `@repo/api`).
- **Reading**: LinkedIn exports map column by column (`fromLinkedIn`), with
  no model. Everything else goes to `ResumeReader`: `gpt-6-luna` with
  structured output shaped like JSON Resume (`shape.ts`), which also lists
  the fields it inferred or is unsure of. `OPENAI_API_KEY` turns it on;
  without it model imports fail with `ImportFailed` and LinkedIn still works.
- **Repair** (`repair`): the result is checked with the validator
  `save_resume` uses (`@repo/resume-editor/validate`). Values with a plain
  meaning are rewritten ("Jan 2020" is `2020-01`, `ada.dev` is
  `https://ada.dev`); others are left out, each with a warning. An import
  never fails because of one bad field.
- **Confidence**: every filled field, by JSON pointer (`/work/0/name`), is
  `high`, `medium` or `low`: lower when the reader marked it, `medium` at
  best when repair rewrote it.
- **Cache and records** (`ImportStore`, `app.imports`): keyed by the SHA-256
  of the input and `IMPORT_VERSION` plus the model, so the same file is
  read once. Each import keeps its hash, kind, time, field count, model and,
  on the row that read it, the parsed result. Never the file or its text.
- **Events**: `import_started` and `import_finished` (`kind`, `ms`,
  `fields_found`, `cached`, `ok`) through `@repo/posthog`; signed out, under
  a one-off id with `$process_person_profile: false`.

Exposed as `POST /api/import` (`@repo/api-server`, works signed out, rate
limited per address) and the MCP tool `import_resume` (text or a public
URL; `Downloader` refuses private addresses).

Tests use `@repo/resume-import/testing`: `fakeReader` runs the real reader
over a scripted `LanguageModel`, so no OpenAI calls; fixtures (a text PDF, a
.docx, a LinkedIn zip) are built in `src/test/fixtures.ts`.

**Scoring the reader without a model**, on made-up resumes only:

- Plain text: `apps/app/scripts/import-eval.ts rules` reads the 65 examples in `@repo/content`, written out as text.
- PDFs: `scripts/import-pdf-fixtures.ts` prints the examples with our themes (A4, as people download them). `apps/app/scripts/import-pdf-eval.ts` then reads each PDF as an upload is read and scores it by theme. It also lists the kinds of fields missed; `--show <kind>` lists each PDF's misses of that kind.
  - 2026-12-20, 228 themes × 3 examples: 69.9% before the fixes below, 78.8% after.
  - 2026-12-21: 89.7% (PDF layout, headings, dates in other languages, names by font size; #1247–#1257).

**Changing a rule safely** (what worked across #1247–#1257):

1. Commit on a branch first. Build the eval from master into its own folder by checking out master's copy of the changed files, then restore them from your commit (never `git checkout HEAD -- dir` over uncommitted work).
2. Compare per theme, not just the total: `--worst 300` from both builds, joined on the theme name. A change that lifts the average can still cost dozens of clean themes 35 points each; ship only with none worse, or a named, small exception.
3. Run the text eval too (`import-eval.ts rules`); it must not drop.
4. Write the lines that must stay as they are before tuning: one skill a line ("Python" / "pandas"), a highlight with a date ("Promoted Mar 2020"), a project called "Study", "Chicago 2019", "Nu Skin". Text alone can't tell "Google Cloud / Professional Cloud Architect" from a name and headline; a PDF's layout (font size, position) can.
5. Prefer the PDF's own drawn order and fix only what's broken in it: re-sorting pages by position lost 7 points.

