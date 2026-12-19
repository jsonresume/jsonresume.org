import { RegistryProvider } from '@effect/atom-react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AfterSave } from './AfterSave';
import { draftAtom } from './state';
import type { Notice } from './useEditorSession';

vi.mock('@repo/posthog/browser', () => ({
  track: () => undefined,
  trackLeaving: () => undefined,
}));

const live: Notice = { tone: 'success', text: 'Saved.', live: true };

const show = (draft: unknown, notice: Notice | undefined) =>
  render(
    <RegistryProvider initialValues={[[draftAtom, draft]]}>
      <AfterSave notice={notice} username="ada" />
    </RegistryProvider>
  );

const precedes = (a: HTMLElement, b: HTMLElement) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('AfterSave', () => {
  it('puts the next section above "live" when only the basics are saved', () => {
    show({ basics: { name: 'Ada' } }, live);
    expect(
      precedes(
        screen.getByText('Next: where you’ve worked'),
        screen.getByText('Your resume is live')
      )
    ).toBe(true);
  });

  it('shows only the notice once there is an entry', () => {
    show({ basics: { name: 'Ada' }, work: [{ name: 'X' }] }, live);
    expect(screen.getByText('Your resume is live')).toBeTruthy();
    expect(screen.queryByText('Next: where you’ve worked')).toBeNull();
  });

  it('says what went wrong, with no next section, when a save fails', () => {
    show(
      { basics: { name: 'Ada' } },
      { tone: 'danger', text: 'That didn’t save.' }
    );
    expect(screen.getByText('That didn’t save.')).toBeTruthy();
    expect(screen.queryByText('Next: where you’ve worked')).toBeNull();
  });

  it('shows nothing before a save', () => {
    const { container } = show({ basics: { name: 'Ada' } }, undefined);
    expect(container.textContent).toBe('');
  });
});
