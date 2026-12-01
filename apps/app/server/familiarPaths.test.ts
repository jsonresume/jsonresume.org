import { describe, expect, it } from 'vitest';
import { familiarPath } from './familiarPaths';

const visit = (path: string, method = 'GET') =>
  familiarPath(new Request(`https://jsonresume.org${path}`, { method }));

describe('familiarPath', () => {
  it('sends another site’s page names to ours, with the query', () => {
    for (const [from, to] of [
      ['/login', '/signin'],
      ['/Login/', '/signin'],
      ['/register', '/signup'],
      ['/account', '/dashboard/settings'],
      ['/settings', '/dashboard/settings'],
      ['/profile', '/dashboard'],
      ['/editor?x=1', '/dashboard/editor?x=1'],
    ]) {
      const moved = visit(from);
      expect(moved?.status, from).toBe(302);
      expect(moved?.headers.get('location'), from).toBe(to);
    }
  });

  it('leaves everything else alone', () => {
    expect(visit('/settings/billing')).toBeUndefined();
    expect(visit('/login', 'POST')).toBeUndefined();
    expect(visit('/kbsali')).toBeUndefined();
  });
});
