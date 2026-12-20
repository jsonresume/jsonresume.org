/**
 * What to say when an import fails, by the error's tag and what was sent.
 * ImportFailed (the default) means the model failed and rules couldn't
 * stand in: pasted text with no name, email or jobs, or a photo or scan,
 * which only the model reads (it was out of credit from 2026-12-13).
 */
export const failed = (
  tag: string | undefined,
  kind: 'file' | 'text' = 'file'
) =>
  tag === 'UnsupportedImport'
    ? 'That isn’t a file we can read. Try a PDF, a Word .docx, a LinkedIn export .zip, a resume.json, or paste the text.'
    : tag === 'ImportTooLarge'
    ? 'That file is over 5 MB. Try a smaller copy, or paste the text.'
    : tag === 'NothingToImport'
    ? 'We couldn’t find any text in it. A scanned PDF is a picture: paste the text instead.'
    : tag === 'TooManyAttempts'
    ? 'That’s a lot of imports in an hour. Wait a little, or start from scratch.'
    : // The model failed and rules couldn't stand in: pasted text with no
    // name, email or jobs in it, or a photo or scan (only the model reads
    // those; it was out of credit from 2026-12-13).
    kind === 'text'
    ? 'We couldn’t find a resume in that text. It needs at least your name, an email or your jobs. Or start from scratch, or from an example for your job below.'
    : 'We can’t read photos or scanned PDFs just now. A PDF with text you can select, a Word .docx, pasted text, a LinkedIn export (.zip) or a resume.json still work. Or start from scratch, or from an example for your job below.';
