import { RegistryProvider, useAtomValue } from '@effect/atom-react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { basicsOnly, NextSection } from './NextSection';
import { draftAtom, goToFieldAtom, openSectionsAtom } from './state';

const tracked = vi.hoisted(() => [] as Array<[string, unknown]>);
vi.mock('@repo/posthog/browser', () => ({
  track: (event: string, props: unknown) => tracked.push([event, props]),
  trackLeaving: (event: string, props: unknown) => tracked.push([event, props]),
}));

function Peek() {
  const draft = useAtomValue(draftAtom);
  const open = useAtomValue(openSectionsAtom);
  const goTo = useAtomValue(goToFieldAtom);
  return <output>{JSON.stringify({ draft, open, goTo })}</output>;
}

const show = (draft: unknown, saved = true) =>
  render(
    <RegistryProvider initialValues={[[draftAtom, draft]]}>
      <NextSection saved={saved} />
      <Peek />
    </RegistryProvider>
  );

const state = () => JSON.parse(screen.getByRole('status').textContent ?? '');

beforeEach(() => {
  tracked.length = 0;
});

describe('basicsOnly', () => {
  it('is true with no entries in work, volunteer, education or projects', () => {
    expect(basicsOnly({ basics: { name: 'Ada' } })).toBe(true);
    expect(basicsOnly({ basics: {}, work: [], skills: [{}] })).toBe(true);
    expect(basicsOnly({ basics: {}, education: [{}] })).toBe(false);
    expect(basicsOnly({ work: [{ name: 'X' }] })).toBe(false);
    expect(basicsOnly(null)).toBe(false);
    expect(basicsOnly([])).toBe(false);
  });
});

describe('NextSection', () => {
  it('after a save with only the basics, adds a job and goes to it', () => {
    show({ basics: { name: 'Ada' } });
    expect(tracked).toEqual([['editor_next_section', { action: 'shown' }]]);
    fireEvent.click(screen.getByRole('button', { name: 'Add a job' }));
    expect(state()).toEqual({
      draft: { basics: { name: 'Ada' }, work: [{}] },
      open: ['basics', 'work'],
      goTo: 'work.0.name',
    });
    expect(tracked.at(-1)).toEqual(['editor_next_section', { action: 'work' }]);
    expect(screen.queryByText('Next: where you’ve worked')).toBeNull();
  });

  it('says nothing before a save, or once there is an entry', () => {
    show({ basics: { name: 'Ada' } }, false);
    expect(screen.queryByRole('button', { name: 'Add a job' })).toBeNull();
    show({ basics: { name: 'Ada' }, work: [{ name: 'X' }] });
    expect(screen.queryByRole('button', { name: 'Add a job' })).toBeNull();
    expect(tracked).toEqual([]);
  });
});
