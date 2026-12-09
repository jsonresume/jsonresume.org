import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HOME_TEST_ENDS, heroFor, homeTestRoute, withHeroB } from './homeTest';

const day = (n: number) => n * 86_400_000 + 3_600_000;

describe('the homepage hero test', () => {
  it('shows B on odd UTC days, A on even ones, and A once it ends', () => {
    expect(heroFor(day(20_431))).toBe('b');
    expect(heroFor(day(20_432))).toBe('a');
    expect(heroFor(HOME_TEST_ENDS + day(1))).toBe('a');
  });

  it('marks the page’s html element, and nothing else', () => {
    expect(withHeroB('<!DOCTYPE html><html lang="en"><head>')).toBe(
      '<!DOCTYPE html><html data-hero="b" lang="en"><head>'
    );
    expect(withHeroB('<html>')).toBe('<html data-hero="b">');
  });

  it('serves B’s page on B’s days and leaves A’s to the static file', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'home-'));
    writeFileSync(join(dir, 'index.html'), '<html lang="en"><h1>Hi</h1>');
    let now = day(20_431);
    const route = homeTestRoute(dir, () => now);
    const b = await route.fetch(new Request('https://jsonresume.test/'));
    expect(await b?.text()).toBe('<html data-hero="b" lang="en"><h1>Hi</h1>');
    expect(b?.headers.get('content-type')).toContain('text/html');
    now = day(20_432);
    expect(await route.fetch(new Request('https://jsonresume.test/'))).toBe(
      undefined
    );
  });
});
