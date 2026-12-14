import { afterEach, describe, expect, it, vi } from 'vitest';
import { cdnAsset, localizeCdnAssets } from './cdn';
import { localizeFontFiles } from './googleFonts';

afterEach(() => vi.unstubAllGlobals());

const get = (path: string) =>
  cdnAsset(new Request(`https://jsonresume.org${path}`));

const SHEET = `/* latin */
@font-face {
  font-family: 'Inter';
  src: url(https://fonts.gstatic.com/s/inter/v21/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa1ZL7.woff2) format('woff2');
}`;

const css = (body: string, status = 200) =>
  new Response(body, {
    status,
    headers: { 'content-type': 'text/css; charset=utf-8' },
  });

describe('localizeCdnAssets with Google Fonts', () => {
  it('points stylesheets at /_cdn, in links and @imports', () => {
    const html = [
      '<link href="https://fonts.googleapis.com/css?family=Lato:300,400,700&amp;subset=latin" rel="stylesheet">',
      '<style>@import url("https://fonts.googleapis.com/css2?family=Inter:wght@400;600&display=swap");</style>',
    ].join('');
    expect(localizeCdnAssets(html)).toBe(
      [
        '<link href="/_cdn/fonts.googleapis.com/css?family=Lato:300,400,700&amp;subset=latin" rel="stylesheet">',
        '<style>@import url("/_cdn/fonts.googleapis.com/css2?family=Inter:wght@400;600&display=swap");</style>',
      ].join('')
    );
  });

  it('drops preconnect hints to Google and keeps others', () => {
    const html = [
      '<link rel="preconnect" href="https://fonts.googleapis.com">',
      '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
      '<link rel="dns-prefetch" href="//fonts.googleapis.com">',
      '<link rel="preconnect" href="https://cdn.example.com">',
    ].join('');
    expect(localizeCdnAssets(html)).toBe(
      '<link rel="preconnect" href="https://cdn.example.com">'
    );
  });

  it('leaves odd queries and other Google URLs alone', () => {
    const html = [
      `<link href="https://fonts.googleapis.com/css2?family=${'a'.repeat(
        600
      )}">`,
      '<link href="https://fonts.googleapis.com/icon?family=Material+Icons">',
    ].join('');
    expect(localizeCdnAssets(html)).toBe(html);
  });
});

describe('localizeFontFiles', () => {
  it('points versioned font files at /_cdn and leaves the rest', () => {
    expect(localizeFontFiles(SHEET)).toContain(
      'url(/_cdn/fonts.gstatic.com/s/inter/v21/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa1ZL7.woff2)'
    );
    const kit = 'url(https://fonts.gstatic.com/l/font?kit=abc&skey=1)';
    expect(localizeFontFiles(kit)).toBe(kit);
  });
});

describe('the Google Fonts stylesheet', () => {
  const path = '/_cdn/fonts.googleapis.com/css2?family=Inter:wght@400;600';

  it('is fetched once as a browser would, with its files pointed here', async () => {
    const fetch = vi.fn(async () => css(SHEET));
    vi.stubGlobal('fetch', fetch);
    const res = await get(path);
    expect(res?.status).toBe(200);
    expect(res?.headers.get('content-type')).toContain('text/css');
    expect(res?.headers.get('cache-control')).toBe('public, max-age=86400');
    expect(await res?.text()).toContain('/_cdn/fonts.gstatic.com/s/inter/v21/');
    await get(path);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0]).toEqual([
      'https://fonts.googleapis.com/css2?family=Inter:wght@400;600',
      expect.objectContaining({
        redirect: 'error',
        headers: { 'user-agent': expect.stringContaining('Chrome/') },
      }),
    ]);
  });

  it('sends the browser to Google when Google refuses us', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => css('', 500))
    );
    const res = await get('/_cdn/fonts.googleapis.com/css?family=Lato');
    expect(res?.status).toBe(302);
    expect(res?.headers.get('location')).toBe(
      'https://fonts.googleapis.com/css?family=Lato'
    );
  });

  it('refuses what is not a stylesheet', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response('<html>', { headers: { 'content-type': 'text/html' } })
      )
    );
    const res = await get('/_cdn/fonts.googleapis.com/css?family=Roboto');
    expect(res?.status).toBe(302);
  });

  it('serves nothing outside stylesheets and versioned font files', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    for (const p of [
      '/_cdn/fonts.googleapis.com/icon?family=Material+Icons',
      '/_cdn/fonts.googleapis.com/css2',
      '/_cdn/fonts.googleapis.com/css2?family=a/../b',
      '/_cdn/fonts.gstatic.com/l/font?kit=abc',
      '/_cdn/fonts.gstatic.com/s/inter/latest/x.woff2',
    ]) {
      expect(await get(p)).toBeUndefined();
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it('serves a versioned font file like a pinned library file', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('wOF2'))
    );
    const res = await get(
      '/_cdn/fonts.gstatic.com/s/inter/v21/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa1ZL7.woff2'
    );
    expect(res?.headers.get('content-type')).toBe('font/woff2');
    expect(res?.headers.get('cache-control')).toContain('immutable');
  });
});
