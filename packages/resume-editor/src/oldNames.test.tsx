import { RegistryProvider, useAtomValue } from '@effect/atom-react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { OldNames } from './OldNames';
import { draftAtom } from './state';

function Draft() {
  return (
    <output data-testid="draft">
      {JSON.stringify(useAtomValue(draftAtom))}
    </output>
  );
}

const shown = (draft: unknown) =>
  render(
    <RegistryProvider initialValues={[[draftAtom, draft]]}>
      <OldNames />
      <Draft />
    </RegistryProvider>
  );

describe('OldNames', () => {
  it('renames fields written before schema 1.0, in the draft', () => {
    shown({
      basics: { name: 'Ada', website: 'https://ada.dev' },
      work: [{ company: 'Engines', position: 'Programmer' }, { name: 'Kept' }],
    });
    expect(screen.getByText(/“website”, “company”/)).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Use the current names' })
    );
    expect(JSON.parse(screen.getByTestId('draft').textContent ?? '')).toEqual({
      basics: { name: 'Ada', url: 'https://ada.dev' },
      work: [{ name: 'Engines', position: 'Programmer' }, { name: 'Kept' }],
    });
    expect(screen.queryByText(/older names/)).toBeNull();
  });

  it('says nothing when every name is current', () => {
    shown({
      work: [{ name: 'Engines', company: 'Old', url: 'https://e.test' }],
    });
    expect(screen.queryByText(/older names/)).toBeNull();
  });
});
