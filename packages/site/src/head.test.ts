import { describe, expect, it } from 'vitest';
import { pageHead } from './head';

describe('pageHead', () => {
  it('links a page to its feed when it has one', () => {
    const head = pageHead({
      title: 'Blog',
      description: 'Notes.',
      path: '/blog',
      feed: { title: 'JSON Resume blog', path: '/blog/feed.xml' },
    });
    expect(head.links).toContainEqual({
      rel: 'alternate',
      type: 'application/atom+xml',
      title: 'JSON Resume blog',
      href: 'https://jsonresume.org/blog/feed.xml',
    });
  });

  it('links only the canonical URL otherwise', () => {
    const head = pageHead({ title: 'A', description: 'B.', path: '/a' });
    expect(head.links).toEqual([
      { rel: 'canonical', href: 'https://jsonresume.org/a' },
    ]);
  });

  it('keeps a search variant out of results, canonical to the clean URL', () => {
    const head = pageHead({
      title: 'Search',
      description: 'B.',
      path: '/explore',
      noindex: true,
    });
    expect(head.meta).toContainEqual({
      name: 'robots',
      content: 'noindex, follow',
    });
    expect(head.links).toEqual([
      { rel: 'canonical', href: 'https://jsonresume.org/explore' },
    ]);
    expect(
      pageHead({ title: 'A', description: 'B.', path: '/a' }).meta
    ).not.toContainEqual(expect.objectContaining({ name: 'robots' }));
  });
});
