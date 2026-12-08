import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const trackLeaving = vi.hoisted(() => vi.fn());
vi.mock('@repo/posthog/browser', () => ({ trackLeaving }));
import { useLeftWhileReading } from './leaving';
import { progressAt, Reading, stage } from './Reading';

afterEach(() => {
  trackLeaving.mockClear();
  vi.useRealTimers();
});

describe('Reading', () => {
  it('says what it is doing as the seconds pass', () => {
    expect(stage(0)).toBe('Opening it');
    expect(stage(8)).toBe('Finding your jobs, schooling and skills');
    expect(stage(20)).toBe('Putting it in order');
    expect(stage(45)).toMatch(/^Still reading/);
  });

  it('moves all the time and never fills before the end', () => {
    const steps = [0, 5, 14, 30, 60, 600].map(progressAt);
    expect(steps[0]).toBe(0);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    expect(new Set(steps.slice(0, 5)).size).toBe(5);
    expect(Math.max(...steps)).toBe(95);
  });

  it('counts up while shown', () => {
    vi.useFakeTimers();
    render(<Reading />);
    const bar = screen.getByRole('progressbar', {
      name: 'Reading your resume',
    });
    expect(bar.getAttribute('aria-valuenow')).toBe('0');
    expect(screen.getByText(/^Opening it…/)).toBeTruthy();
    act(() => vi.advanceTimersByTime(15_000));
    expect(screen.getByText(/^Putting it in order…/)).toBeTruthy();
    expect(Number(bar.getAttribute('aria-valuenow'))).toBeGreaterThan(50);
  });
});

describe('useLeftWhileReading', () => {
  it('tracks leaving the page while reading, once, with the wait', () => {
    vi.useFakeTimers();
    const { result, unmount } = renderHook(() => useLeftWhileReading());
    result.current.begin('file');
    vi.advanceTimersByTime(12_000);
    window.dispatchEvent(new Event('pagehide'));
    unmount();
    expect(trackLeaving).toHaveBeenCalledTimes(1);
    expect(trackLeaving).toHaveBeenCalledWith('start_import_left', {
      kind: 'file',
      seconds: 12,
    });
  });

  it('tracks going elsewhere on the site while reading', () => {
    const { result, unmount } = renderHook(() => useLeftWhileReading());
    result.current.begin('text');
    unmount();
    expect(trackLeaving).toHaveBeenCalledWith(
      'start_import_left',
      expect.objectContaining({ kind: 'text' })
    );
  });

  it('tracks nothing once the reading is done', () => {
    const { result, unmount } = renderHook(() => useLeftWhileReading());
    result.current.begin('file');
    result.current.end();
    window.dispatchEvent(new Event('pagehide'));
    unmount();
    expect(trackLeaving).not.toHaveBeenCalled();
  });
});
