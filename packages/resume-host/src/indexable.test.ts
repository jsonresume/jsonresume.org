import { describe, expect, it } from 'vitest';
import { isIndexable, pageHeaders } from './indexable';

describe('isIndexable', () => {
  it('wants a name and at least one section with an entry', () => {
    expect(isIndexable({ basics: { name: 'Ada' }, work: [{}] })).toBe(true);
    expect(isIndexable({ basics: { name: 'Ada' }, skills: [{}] })).toBe(true);
    expect(
      isIndexable({
        basics: { name: 'Ada', label: 'Shop', url: 'https://x.example' },
      })
    ).toBe(false);
    expect(isIndexable({ basics: { name: ' ' }, work: [{}] })).toBe(false);
    expect(isIndexable({ basics: { name: 'Ada' }, work: [] })).toBe(false);
    expect(isIndexable({ basics: { name: 'Ada' }, interests: [{}] })).toBe(
      false
    );
    expect(isIndexable(null)).toBe(false);
  });

  it('is not a name with only linked projects (an advert)', () => {
    const shop = { name: 'Shop', url: 'https://shop.example' };
    expect(isIndexable({ basics: { name: 'Ada' }, projects: [shop] })).toBe(
      false
    );
    expect(
      isIndexable({ basics: { name: 'Ada' }, projects: [{ name: 'Tool' }] })
    ).toBe(true);
  });

  it('adds noindex to the page headers only when it is not', () => {
    expect(pageHeaders({ basics: { name: 'Ada' } })['x-robots-tag']).toBe(
      'noindex'
    );
    expect(
      pageHeaders({ basics: { name: 'Ada' }, work: [{}] })['x-robots-tag']
    ).toBeUndefined();
    expect(pageHeaders({})['content-type']).toBe('text/html; charset=utf-8');
  });
});
