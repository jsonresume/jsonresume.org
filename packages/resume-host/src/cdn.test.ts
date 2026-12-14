import { afterEach, describe, expect, it, vi } from 'vitest';
import { cdnAsset, localizeCdnAssets } from './cdn';

const BOOTSTRAP =
  'https://maxcdn.bootstrapcdn.com/bootstrap/3.3.7/css/bootstrap.min.css';

afterEach(() => vi.unstubAllGlobals());

const get = (path: string) =>
  cdnAsset(new Request(`https://jsonresume.org${path}`));

describe('localizeCdnAssets', () => {
  it('points pinned library files at /_cdn, keeping their attributes', () => {
    const html = [
      `<link href="${BOOTSTRAP}" rel="stylesheet" integrity="sha384-x" crossorigin="anonymous">`,
      '<script src="https://ajax.googleapis.com/ajax/libs/jquery/1.11.0/jquery.min.js"></script>',
      '<style>@font-face{src:url("//unpkg.com/jsonresume-theme-elegant@1.12.0/assets/icomoon/fonts/icomoon.woff?f218wo")}</style>',
    ].join('');
    expect(localizeCdnAssets(html)).toBe(
      [
        '<link href="/_cdn/maxcdn.bootstrapcdn.com/bootstrap/3.3.7/css/bootstrap.min.css" rel="stylesheet" integrity="sha384-x" crossorigin="anonymous">',
        '<script src="/_cdn/ajax.googleapis.com/ajax/libs/jquery/1.11.0/jquery.min.js"></script>',
        '<style>@font-face{src:url("/_cdn/unpkg.com/jsonresume-theme-elegant@1.12.0/assets/icomoon/fonts/icomoon.woff?f218wo")}</style>',
      ].join('')
    );
  });

  it('leaves links in the resume, unpinned files and other hosts alone', () => {
    const html = [
      `<a href="${BOOTSTRAP}">Bootstrap</a>`,
      '<link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/latest/css/all.css">',
      '<link href="https://unpkg.com/some-package@1.0.0/index.css">',
      '<a href="https://fonts.googleapis.com/css?family=Lato">Lato</a>',
    ].join('');
    expect(localizeCdnAssets(html)).toBe(html);
  });
});

describe('cdnAsset', () => {
  it('serves a pinned file from the CDN once, then from memory', async () => {
    const fetch = vi.fn(async () => new Response('body{}'));
    vi.stubGlobal('fetch', fetch);
    const path =
      '/_cdn/cdnjs.cloudflare.com/ajax/libs/octicons/2.0.2/octicons.min.css';
    const first = await get(path);
    expect(first?.status).toBe(200);
    expect(first?.headers.get('content-type')).toContain('text/css');
    expect(first?.headers.get('cache-control')).toContain('immutable');
    expect(await first?.text()).toBe('body{}');
    expect(await (await get(`${path}?v=1`))?.text()).toBe('body{}');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0]).toEqual([
      'https://cdnjs.cloudflare.com/ajax/libs/octicons/2.0.2/octicons.min.css',
      expect.objectContaining({ redirect: 'error' }),
    ]);
  });

  it('sends the browser to the CDN when it cannot fetch the file', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 503 }))
    );
    const res = await get(
      '/_cdn/maxcdn.bootstrapcdn.com/font-awesome/4.7.0/fonts/fontawesome-webfont.woff2?v=4.7.0'
    );
    expect(res?.status).toBe(302);
    expect(res?.headers.get('location')).toBe(
      'https://maxcdn.bootstrapcdn.com/font-awesome/4.7.0/fonts/fontawesome-webfont.woff2?v=4.7.0'
    );
  });

  it('serves nothing outside the pinned libraries', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    for (const path of [
      '/_cdn/evil.example/bootstrap/3.3.7/x.css',
      '/_cdn/__proto__/x.css',
      '/_cdn/unpkg.com/other@1.0.0/assets/x.js',
      '/_cdn/maxcdn.bootstrapcdn.com/bootstrap/3.3.7/../../x.css',
      '/_cdn/maxcdn.bootstrapcdn.com/bootstrap/3.3.7/fonts/x.svg',
      '/_cdn/maxcdn.bootstrapcdn.com/bootstrap/3.3.7/x%2e%2e/x.css',
      '/_cdn/maxcdn.bootstrapcdn.com',
    ]) {
      expect(await get(path)).toBeUndefined();
    }
    expect(fetch).not.toHaveBeenCalled();
  });
});
