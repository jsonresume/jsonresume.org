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
    expect(applyIn('Acme | https://news.ycombinator.com/item?id=1')).toBe(null);
    expect(applyIn('Interested? Logo: https://acme.com/logo.png')).toBe(null);
  });

  it('takes the next sentence only when it opens with a link (review of #1222)', () => {
    expect(
      applyIn(
        'Apply below. Our blog: https://acme.com/blog. Write to hiring@acme.com'
      )
    ).toBe('hiring@acme.com');
  });
});
