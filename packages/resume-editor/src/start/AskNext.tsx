import { Button, Callout, Text } from '@jsonresume/ui';
import { pathwaysHref, type PathwaysAsk } from '@repo/api/pathways';
import { useEffect, useState } from 'react';
import {
  askInUrl,
  askLabel,
  clearStartAsk,
  keepStartAsk,
  readStartAsk,
} from './ask';
import { startEvent } from './events';

/**
 * On /start from a job page: keeps the question it came with and says
 * what happens after saving. Read after the first render (the address and
 * storage are the browser's), so the server's page matches.
 */
export function StartAskNote() {
  const [ask, setAsk] = useState<PathwaysAsk>();
  useEffect(() => {
    const fromUrl = askInUrl(window.location.search);
    if (fromUrl) {
      keepStartAsk(fromUrl);
      startEvent('start_job_ask', { do: fromUrl.do });
    }
    setAsk(fromUrl ?? readStartAsk());
  }, []);
  if (!ask) return null;
  return (
    <Text size="sm" tone="muted">
      From the job you were reading: once your resume is saved, Pathways will{' '}
      {askLabel(ask)}.
    </Text>
  );
}

/** In the editor once the resume is saved: on to the question it came with. */
export function StartAskNext({ saved }: { saved: boolean }) {
  const [ask, setAsk] = useState<PathwaysAsk>();
  useEffect(() => {
    if (saved) setAsk(readStartAsk());
  }, [saved]);
  if (!ask) return null;
  return (
    <Callout tone="brand" title="Next: the job you came from">
      <Button asChild size="sm" variant="primary">
        <a
          href={pathwaysHref(ask)}
          onClick={() => {
            clearStartAsk();
            startEvent('start_job_ask_continued', { do: ask.do }, true);
          }}
        >
          Ask Pathways to {askLabel(ask)}
        </a>
      </Button>
    </Callout>
  );
}
