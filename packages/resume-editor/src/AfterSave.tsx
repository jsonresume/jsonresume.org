import { Callout } from '@jsonresume/ui';
import { Live } from './Live';
import { NextSection } from './NextSection';
import { StartAskNext } from './start/AskNext';
import type { Notice } from './useEditorSession';

/**
 * What a save says, in order: the next section first when the resume holds
 * only the basics, then the notice (on the first save, where the page is
 * live), then /start's next ask. Below "Your resume is live", the next
 * section was missed: 1 of 11 people shown it added a job while "Copy your
 * link" was clicked 25 times, sharing a page with only a name (21 days to
 * 2026-12-19).
 */
export function AfterSave({
  notice,
  username,
}: {
  notice: Notice | undefined;
  username: string;
}) {
  const saved = notice?.tone === 'success';
  return (
    <>
      <NextSection saved={saved} />
      {notice?.live ? (
        <Live username={username} />
      ) : notice ? (
        <Callout tone={notice.tone}>{notice.text}</Callout>
      ) : null}
      <StartAskNext saved={saved} />
    </>
  );
}
