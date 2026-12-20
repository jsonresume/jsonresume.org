/**
 * What to say when an import fails, by the error's tag and what was sent.
 * ImportFailed means the model failed and the basic (rules) reader found
 * nothing to stand in with: a photo or a scan, which only the model reads
 * (it was out of credit from 2026-12-13), or text with no name, email,
 * job or school it could pick out. Other tags ('default': the network, a
 * server fault) get a plain try-again.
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
    ? kind === 'text'
      ? 'There isn’t enough there to read a resume from. Paste the whole resume, or start from scratch.'
      : 'We couldn’t find any text in it. A scanned PDF is a picture: paste the text instead.'
    : tag === 'TooManyAttempts'
    ? 'That’s a lot of imports in an hour. Wait a little, or start from scratch.'
    : tag === 'ImportFailed'
    ? kind === 'text'
      ? 'We couldn’t pick out a resume from that text. Our AI reader is down just now, and the basic one needs at least a name, an email, a job or a school. Or start from scratch, or from an example for your job below.'
      : 'We couldn’t read that file just now. Photos and scanned PDFs need our AI reader, which is down, and the basic one found nothing it could pick out. Pasting the text may work; a LinkedIn export (.zip) or a resume.json always does. Or start from scratch, or from an example for your job below.'
    : 'Something went wrong reading it. Try again in a moment, or start from scratch.';
