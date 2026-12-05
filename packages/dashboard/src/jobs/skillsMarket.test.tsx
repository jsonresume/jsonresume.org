import { RegistryProvider } from '@effect/atom-react';
import { fireEvent, render, screen } from '@testing-library/react';
import { Atom, AsyncResult } from 'effect/reactivity';
import { describe, expect, it, vi } from 'vitest';
import { SkillsMarket } from './SkillsMarket';

const track = vi.fn();
vi.mock('@repo/posthog/browser', () => ({
  track: (...args: unknown[]) => track(...args),
}));

const { market } = vi.hoisted(() => {
  const skill = (
    key: string,
    name: string,
    posts: number,
    tracked: boolean
  ) => ({
    key,
    name,
    posts,
    share: posts / 100,
    before: 0.05,
    perJob: posts > 0 ? 2.5 : null,
    payMedian: posts > 0 ? 160_000 : null,
    tracked,
  });
  return {
    market: {
      window: { from: '2026-09', to: '2026-11', posts: 100 },
      skills: [
        skill('rust', 'Rust', 8, true),
        skill('cobol', 'COBOL', 0, false),
      ],
    },
  };
});

vi.mock('@repo/api-client', () => ({
  mySkillsMarketAtom: Atom.make(AsyncResult.success(market)),
}));

describe('SkillsMarket', () => {
  it('shows each skill against the market, and tracks seeing and following it', () => {
    render(
      <RegistryProvider>
        <SkillsMarket />
      </RegistryProvider>
    );
    const rust = screen.getByRole('link', { name: 'Rust' });
    expect(rust).toHaveAttribute('href', '/jobs/trends/rust');
    expect(screen.getByText('8% (+3 pts)')).toBeInTheDocument();
    expect(screen.getByText('Not asked for')).toBeInTheDocument();
    expect(track).toHaveBeenCalledWith('skills_market_shown', {
      skills: 2,
      asked: 1,
    });
    rust.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(rust);
    expect(track).toHaveBeenCalledWith('skills_market_clicked', {
      position: 0,
    });
  });
});
