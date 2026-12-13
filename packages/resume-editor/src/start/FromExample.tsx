import { useAtomSet } from '@effect/atom-react';
import { Select, Text } from '@jsonresume/ui';
import { useEffect, useState } from 'react';
import { startEvent } from './events';
import * as s from './start.css';
import { startImportAtom, startResumeAtom, startStepAtom } from './state';

interface Choice {
  slug: string;
  role: string;
  field: string;
}

const content = () => import('@repo/content/documents');

const byField = (choices: ReadonlyArray<Choice>) => {
  const groups = new Map<string, Choice[]>();
  for (const c of choices)
    groups.set(c.field, [...(groups.get(c.field) ?? []), c]);
  return [...groups];
};

/**
 * For a visitor with no resume to hand: begin from the example for their
 * job, shown in a theme at once, then made their own. In 14 days to
 * 2026-12-13, 178 /start visitors tried no way in; 86 went to browse themes,
 * the guides or the schema instead. Counted as start_example_chosen.
 */
export function FromExample({ disabled }: { disabled: boolean }) {
  const [choices, setChoices] = useState<ReadonlyArray<Choice>>([]);
  const setResult = useAtomSet(startImportAtom);
  const setResume = useAtomSet(startResumeAtom);
  const setStep = useAtomSet(startStepAtom);
  useEffect(() => {
    let live = true;
    void content().then((m) => {
      if (live) setChoices(m.exampleIndex());
    });
    return () => {
      live = false;
    };
  }, []);
  const choose = async (slug: string) => {
    const found = slug ? await (await content()).loadExample(slug) : undefined;
    if (!found) return;
    startEvent('start_example_chosen', { example: slug });
    setResult(null);
    setResume(found.resume);
    setStep('preview');
  };
  return (
    <label className={s.fromExample}>
      <Text as="span" size="sm">
        No resume to hand? Begin from an example for your job:
      </Text>
      <Select
        inline
        value=""
        disabled={disabled || choices.length === 0}
        onChange={(e) => void choose(e.target.value)}
      >
        <option value="">Choose a job</option>
        {byField(choices).map(([field, list]) => (
          <optgroup key={field} label={field}>
            {list.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.role}
              </option>
            ))}
          </optgroup>
        ))}
      </Select>
    </label>
  );
}
