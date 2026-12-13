// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSectionInHash } from './useSectionInHash';

function Page({ ready }: { ready: boolean }) {
  useSectionInHash(ready);
  return ready ? <section id="privacy">Privacy</section> : null;
}

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

const frames = () =>
  vi
    .spyOn(window, 'requestAnimationFrame')
    .mockImplementation((run: (time: number) => void) => {
      run(0);
      return 1;
    });

describe('useSectionInHash', () => {
  it('scrolls to the named section once the page is ready, and only once', () => {
    frames();
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    window.history.replaceState(null, '', '/dashboard/settings#privacy');
    const { rerender } = render(<Page ready={false} />);
    expect(scroll).not.toHaveBeenCalled();
    rerender(<Page ready />);
    expect(scroll).toHaveBeenCalledTimes(1);
    rerender(<Page ready />);
    expect(scroll).toHaveBeenCalledTimes(1);
  });

  it('does nothing without a hash', () => {
    frames();
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    render(<Page ready />);
    expect(scroll).not.toHaveBeenCalled();
  });
});
