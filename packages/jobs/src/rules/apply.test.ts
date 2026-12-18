import { describe, expect, it } from 'vitest';
import { applyIn } from './apply';

describe('where to apply (rules)', () => {
  it('takes a link in the sentence after one that says how', () => {
    expect(applyIn('Interested? Apply here! https://app.loxo.co/job/x1')).toBe(
      'https://app.loxo.co/job/x1'
    );
    expect(
      applyIn('Interested? Schedule a quick intro: https://cal.com/acme')
    ).toBe('https://cal.com/acme');
  });

  it('falls back to any link, as the model takes a company site', () => {
    expect(applyIn('Acme | https://acme.com/ | Multiple\nWe build.')).toBe(
      'https://acme.com/'
    );
    // A form or an address still comes first.
    expect(
      applyIn('Acme | https://acme.com/\nWrite to jobs@acme.com today')
    ).toBe('jobs@acme.com');
    expect(applyIn('We build tools for teams.')).toBe(null);
  });
});
