import { useAtom } from '@effect/atom-react';
import { Button, Callout } from '@jsonresume/ui';
import { olderNames, withCurrentNames } from '@repo/resume-formats/names';
import { Predicate } from 'effect';
import { useDeferredValue, useMemo } from 'react';
import { draftAtom } from './state';

/** "company" for work[0].company, each name once. */
const namesOf = (paths: ReadonlyArray<string>) => [
  ...new Set(paths.map((path) => path.slice(path.lastIndexOf('.') + 1))),
];

/**
 * Fields under the names they had before schema 1.0 (a quarter of jobs in
 * public resumes still say company): the page shows them, but the form
 * edits the current names, so it looked empty. One click renames them in
 * the draft; Save keeps it.
 */
export function OldNames() {
  const [draft, setDraft] = useAtom(draftAtom);
  const settled = useDeferredValue(draft);
  const paths = useMemo(
    () => (Predicate.isObject(settled) ? olderNames(settled) : []),
    [settled]
  );
  if (paths.length === 0 || !Predicate.isObject(draft)) return null;
  const names = namesOf(paths);
  return (
    <Callout tone="info" title="Some fields use their older names">
      Your page shows {names.map((n) => `“${n}”`).join(', ')}, but the form
      edits the names the schema uses now, so they look empty here.{' '}
      <Button
        variant="secondary"
        size="sm"
        onClick={() => setDraft(withCurrentNames(draft, { move: true }))}
      >
        Use the current names
      </Button>
    </Callout>
  );
}
