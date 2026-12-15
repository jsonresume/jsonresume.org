import type { McpToolInfo } from './catalog';

/** The catalog's ways to a first resume: import (@repo/resume-import) and the example resumes. */
export const importTools: ReadonlyArray<McpToolInfo> = [
  {
    name: 'import_resume',
    group: 'resume',
    description:
      'Turn a resume the user already has into JSON Resume: pasted text, or a public URL of a PDF (scans too), a Word document (.docx), a photo or screenshot (PNG, JPEG, WebP) or a LinkedIn data export (.zip). Returns the resume (schema-valid), how sure the import is of each field (by JSON pointer, e.g. /work/0/startDate: high, medium or low), and what was left out. withoutAi: true means the model was unavailable and simple rules read it: names, titles, companies and schools are guesses (low) to check with the user; the rest was copied as written. Nothing is saved: show the user the result, especially low-confidence fields, then save it with save_resume.',
    writes: false,
  },
  {
    name: 'list_examples',
    group: 'resume',
    description:
      'The example resumes on jsonresume.org/examples, one per job (Software Engineer, Registered Nurse, Accountant…), grouped by field: slug, job title, field and page. Optionally only one field; fields lists them all. Use one when the user has no resume yet, or wants to see how a resume for a job is usually written.',
    writes: false,
  },
  {
    name: 'get_example',
    group: 'resume',
    description:
      'One example resume in full (JSON Resume), with why it works (intro), what to copy from it (tips), a jobs board search for the role when there is one (jobs), its page, and startUrl: a link that opens it on jsonresume.org/start to make it the user’s own. The person in it is made up: never save it as the user’s resume unchanged; use it as a model, or replace its details with theirs first.',
    writes: false,
  },
];
