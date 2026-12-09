/**
 * Copy for /@username when there is no resume to show. Checked 23 October
 * 2026 against @repo/resume-host (which decides the problem) and the
 * registry's behaviour it replaces.
 */

export interface ProblemCopy {
  title: string;
  /** Markdown, one paragraph. */
  body: string;
}

type Copy = (details: {
  username: string;
  file?: string;
  theme?: string;
  extension?: string;
}) => ProblemCopy;

export const problems: Record<
  | 'no-user'
  | 'no-gist'
  | 'unpublished'
  | 'private'
  | 'no-variant'
  | 'not-json'
  | 'not-object'
  | 'github-down'
  | 'theme-missing'
  | 'theme-failed'
  | 'pdf-failed'
  | 'unknown-format',
  Copy
> = {
  'no-user': ({ username }) => ({
    title: `No resume at @${username}`,
    body: `There is no GitHub user called ${username}. Resumes here are found by GitHub username, so check the spelling.`,
  }),
  'no-gist': ({ username, file = 'resume.json' }) =>
    // ?gistname= asks for another file (resume-fr.json): people copy the
    // pattern from Getting started, and the main resume may well exist.
    file === 'resume.json'
      ? {
          title: `@${username} hasn’t published a resume`,
          body: `We looked for a public gist with a file named \`resume.json\` on ${username}’s GitHub account and didn’t find one. A secret gist can’t be seen here; you can make it public from its page on GitHub.`,
        }
      : {
          title: `@${username} has no ${file}`,
          body: `We looked for a public gist with a file named \`${file}\` on ${username}’s GitHub account and didn’t find one. Their main resume, if they have one, is at /@${username}.`,
        },
  unpublished: ({ username }) => ({
    title: `@${username} hasn’t published yet`,
    body: `This name belongs to a JSON Resume account. The page goes live once its owner adds a resume (and confirms their email, if they signed up with one).`,
  }),
  private: ({ username }) => ({
    title: `@${username} keeps their resume private`,
    body: `This name belongs to a JSON Resume account whose owner shows their page only to themselves. If it’s yours, sign in to see it.`,
  }),
  'no-variant': ({ username, file = '' }) => ({
    title: `@${username} has no version called ${file}`,
    body: `It may have been renamed or removed. Their main resume is at /@${username}.`,
  }),
  'not-json': ({ username, file = 'resume.json' }) => ({
    title: 'This resume has a typo',
    body: `\`${file}\` in ${username}’s gist isn’t valid JSON, so it can’t be shown. Look near the place the error points to: a missing comma or quote is the usual cause.`,
  }),
  'not-object': ({ username, file = 'resume.json' }) => ({
    title: 'This resume isn’t in the right shape',
    body: `\`${file}\` in ${username}’s gist must hold one JSON object, starting with \`{\`, with sections such as \`basics\` and \`work\`.`,
  }),
  'github-down': ({ username }) => ({
    title: 'GitHub isn’t answering',
    body: `Resumes are read from GitHub, which didn’t respond, and we have no saved copy of ${username}’s yet. Try again in a minute.`,
  }),
  'theme-missing': ({ theme = '' }) => ({
    title: `There is no “${theme}” theme`,
    body: 'The theme in the address or in the resume’s `meta.theme` isn’t one we have. Pick one from the gallery, or open the resume in the default theme.',
  }),
  'theme-failed': ({ theme = '' }) => ({
    title: `The ${theme} theme couldn’t show this resume`,
    body: 'The theme stopped on something in this resume. Try another theme; if this one should work, please report it.',
  }),
  'pdf-failed': ({ username, theme = '' }) => ({
    title: 'The PDF couldn’t be made just now',
    body: `Printing ${username}’s resume in the ${theme} theme didn’t finish. Try again in a moment, or open the page and use your browser’s **Print → Save as PDF**.`,
  }),
  'unknown-format': ({ extension = '' }) => ({
    title: `We don’t serve .${extension} files`,
    body: 'A resume is available as a web page, a PDF or a Word document, as JSON, YAML, plain text, Markdown or RenderCV, and as a QR code that links to the page.',
  }),
};

/**
 * The owner, signed in, at their own page before it has a resume: told to
 * sign in, one reloaded it four times before finding the dashboard.
 */
export const yours = (username: string): ProblemCopy => ({
  title: 'Your page is waiting for a resume',
  body: `Add one and it goes live at jsonresume.org/@${username}: bring the resume you have, or write it in the editor.`,
});

/** The other formats, linked from the page. */
export const formats = [
  { label: 'PDF', extension: 'pdf' },
  { label: 'Word', extension: 'docx' },
  { label: 'JSON', extension: 'json' },
  { label: 'YAML', extension: 'yaml' },
  { label: 'Plain text', extension: 'txt' },
  { label: 'Markdown', extension: 'md' },
  { label: 'RenderCV', extension: 'rendercv' },
  { label: 'QR code', extension: 'qr' },
] as const;

export const reportIssue =
  'https://github.com/jsonresume/jsonresume.org/issues/new';
