import { failWith } from './context';

/**
 * Why a save failed, as the tool error an assistant reads: the resume's
 * own problem, the gist permission still to grant, or GitHub not answering.
 * Its kind is the error's tag.
 */
export const saveError = (e: { _tag: string; message?: string }) =>
  failWith(
    e._tag === 'InvalidResume'
      ? e.message ?? 'That is not a resume.'
      : e._tag === 'GistPermissionNeeded'
      ? 'Your page reads your resume from your GitHub gist, and GitHub has not let jsonresume.org write to it. Ask the user to allow it at https://jsonresume.org/dashboard/resume, or switch the source with set_resume_source.'
      : 'GitHub did not answer, so the gist was not updated. Try again in a minute.',
    e._tag
  );
