import { RegistryProvider, useAtomValue } from '@effect/atom-react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const track = vi.hoisted(() => vi.fn());
vi.mock('@repo/posthog/browser', () => ({ track, trackLeaving: track }));
import { FromExample } from './FromExample';
import { startResumeAtom, startStepAtom } from './state';

function Shown() {
  const step = useAtomValue(startStepAtom);
  const resume = useAtomValue(startResumeAtom);
  return (
    <output data-testid="shown">
      {step}:{JSON.stringify(resume).length > 100 ? 'filled' : ''}
    </output>
  );
}

const show = (disabled = false) =>
  render(
    <RegistryProvider>
      <FromExample disabled={disabled} />
      <Shown />
    </RegistryProvider>
  );

describe('/start: begin from an example', () => {
  it('lists every example by field and opens the chosen one in the preview', async () => {
    show();
    const picker = screen.getByRole('combobox', {
      name: /no resume to hand\? begin from an example for your job/i,
    });
    await waitFor(() => expect(picker).toBeEnabled());
    expect(
      screen.getByRole('group', { name: 'Technology' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'Data Engineer' })
    ).toBeInTheDocument();
    fireEvent.change(picker, { target: { value: 'data-engineer' } });
    await waitFor(() =>
      expect(screen.getByTestId('shown').textContent).toBe('preview:filled')
    );
    expect(track).toHaveBeenCalledWith('start_example_chosen', {
      example: 'data-engineer',
    });
    // The picker resets, so the same choice can be made again.
    expect(picker).toHaveValue('');
  });

  it('stays off while a file or text is being read', async () => {
    show(true);
    const picker = screen.getByRole('combobox');
    await waitFor(() =>
      expect(screen.getAllByRole('option').length).toBeGreaterThan(50)
    );
    expect(picker).toBeDisabled();
  });
});
