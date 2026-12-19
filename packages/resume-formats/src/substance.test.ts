import { describe, expect, it } from 'vitest';
import { hasSubstance } from './substance';

const site = (url: string) => ({ name: 'Shop', url, description: 'Best.' });

describe('hasSubstance', () => {
  it('wants at least one section with an entry', () => {
    expect(hasSubstance({ basics: { name: 'Ada' }, work: [{}] })).toBe(true);
    expect(hasSubstance({ skills: [{ name: 'Go' }] })).toBe(true);
    expect(hasSubstance({ basics: { url: 'https://x.example' } })).toBe(false);
    expect(hasSubstance({ work: [] })).toBe(false);
    expect(hasSubstance({ work: ['text, not an entry'] })).toBe(false);
    expect(hasSubstance({ interests: [{ name: 'Chess' }] })).toBe(false);
    expect(hasSubstance(null)).toBe(false);
    expect(hasSubstance([{ work: [{}] }])).toBe(false);
  });

  it('is not only projects that are each a link', () => {
    expect(hasSubstance({ projects: [site('https://a.example')] })).toBe(false);
    expect(
      hasSubstance({
        projects: [site('https://a.example'), site(' HTTP://b.example/x ')],
      })
    ).toBe(false);
  });

  it('counts projects with one unlinked, or alongside another section', () => {
    expect(
      hasSubstance({ projects: [site('https://a.example'), { name: 'Tool' }] })
    ).toBe(true);
    expect(hasSubstance({ projects: [site('a.example')] })).toBe(true);
    expect(
      hasSubstance({ projects: [site('https://a.example'), 'Tool'] })
    ).toBe(true);
    expect(
      hasSubstance({
        projects: [site('https://a.example')],
        education: [{ institution: 'Uni' }],
      })
    ).toBe(true);
  });
});
