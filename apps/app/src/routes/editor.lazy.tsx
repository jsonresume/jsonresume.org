import { useAtomValue } from '@effect/atom-react';
import { useSession } from '@repo/dashboard';
import {
  confirmLeave,
  ResumeEditor,
  unsavedWorkAtom,
} from '@repo/resume-editor';
import { createLazyRoute, useBlocker } from '@tanstack/react-router';

/** Its own chunk: the code editor and form only load here. */
export const EditorRoute = createLazyRoute('/dashboard/editor')({
  component: function EditorRouteComponent() {
    const { username } = useSession();
    const unsaved = useAtomValue(unsavedWorkAtom);
    // Links to other pages ask first while there are unsaved changes; the
    // editor's own ?mode and ?panel changes stay on this page and never do.
    // Closing the tab is the editor's beforeunload warning.
    useBlocker({
      shouldBlockFn: ({ current, next }) =>
        current.pathname !== next.pathname && !confirmLeave(next.pathname),
      disabled: !unsaved,
      enableBeforeUnload: false,
    });
    return <ResumeEditor username={username} />;
  },
});
