import { useAtomSet } from '@effect/atom-react';
import { errorTag, importPdfAtom } from '@repo/api-client';
import { Button, Text } from '@jsonresume/ui';
import { Exit } from 'effect';
import { useState } from 'react';
import { downloadBlob, downloadJson } from '../downloadJson';
import { serialize } from '../state';
import type { Json } from '../values';
import { startEvent } from './events';

const LIMITED =
  'That’s a lot of PDFs from here in an hour. Save it and download it from your page, or try again later.';
const FAILED = 'The PDF couldn’t be made just now. Try again in a moment.';

/**
 * Without an account: the resume as a PDF, printed by the server as its
 * page's PDF is, or as resume.json. Half the people who saw their resume
 * here left with neither, most after trying themes.
 */
export function TakeIt({ resume, theme }: { resume: Json; theme: string }) {
  const print = useAtomSet(importPdfAtom, { mode: 'promiseExit' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const pdf = async () => {
    setBusy(true);
    setError(undefined);
    const exit = await print({ payload: { resume, theme } });
    setBusy(false);
    const reason = Exit.isFailure(exit) ? errorTag(exit) ?? 'unknown' : null;
    startEvent('start_pdf_downloaded', { theme, ok: reason === null, reason });
    if (Exit.isFailure(exit))
      return setError(reason === 'TooManyAttempts' ? LIMITED : FAILED);
    downloadBlob(
      new Blob([new Uint8Array(exit.value)], { type: 'application/pdf' }),
      'resume.pdf'
    );
  };

  return (
    <>
      <Text size="sm" tone="muted">
        No account? Download it as{' '}
        <Button variant="link" loading={busy} onClick={pdf}>
          a PDF
        </Button>{' '}
        or as{' '}
        <Button
          variant="link"
          onClick={() => {
            startEvent('start_json_downloaded', { theme });
            downloadJson(serialize(resume));
          }}
        >
          resume.json
        </Button>{' '}
        and keep it.
      </Text>
      {error ? (
        <Text size="sm" tone="danger" role="alert">
          {error}
        </Text>
      ) : null}
    </>
  );
}
