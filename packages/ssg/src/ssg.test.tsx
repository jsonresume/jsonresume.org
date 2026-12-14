import {
  createRootRoute,
  createRoute,
  createRouter,
  HeadContent,
  notFound,
  Outlet,
  Scripts,
} from '@tanstack/react-router';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { routerManifestFromVite } from './manifest';
import { lazyRouteIds, lazyRouteMap } from './vite';
import { createRenderer, fileForPath, prerender, staticPaths } from './server';

const root = createRootRoute({
  head: () => ({ meta: [{ charSet: 'utf-8' }, { title: 'Site' }] }),
  component: () => (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <Outlet />
        <Scripts />
      </body>
    </html>
  ),
  notFoundComponent: () => <h1>Not found</h1>,
});
const about = createRoute({
  getParentRoute: () => root,
  path: '/about',
  head: () => ({
    meta: [{ title: 'About' }],
    links: [{ rel: 'canonical', href: 'https://example.org/about' }],
  }),
  component: () => <h1>About page</h1>,
});
const post = createRoute({
  getParentRoute: () => root,
  path: '/posts/$id',
  loader: ({ params }) => {
    if (params.id !== 'known') throw notFound();
    return { title: `Post ${params.id}` };
  },
  component: function Post() {
    return <h1>{post.useLoaderData().title}</h1>;
  },
});
const routeTree = root.addChildren([about, post]);
const manifest = routerManifestFromVite(
  {
    'src/entry-client.tsx': {
      file: 'assets/entry-abc.js',
      isEntry: true,
      css: ['assets/entry-abc.css'],
      imports: ['_vendor.js'],
    },
    '_vendor.js': {
      file: 'assets/vendor-def.js',
      css: ['assets/vendor-def.css'],
    },
  },
  'src/entry-client.tsx'
);
const render = createRenderer({
  createRouter: () => createRouter({ routeTree }),
  manifest,
});
const get = (path: string) => render(new Request(`https://example.org${path}`));

describe('routerManifestFromVite', () => {
  it('puts the entry script, its CSS and preloads on the root route', () => {
    expect(manifest.routes.__root__).toEqual({
      css: ['/assets/entry-abc.css', '/assets/vendor-def.css'],
      preloads: ['/assets/vendor-def.js'],
      scripts: [{ attrs: { type: 'module', src: '/assets/entry-abc.js' } }],
    });
  });
  it("gives a route its lazy page's chunk, imports and CSS, minus the shell's", () => {
    const routed = routerManifestFromVite(
      {
        'src/entry-client.tsx': {
          file: 'assets/entry-abc.js',
          isEntry: true,
          css: ['assets/entry-abc.css'],
          imports: ['_vendor.js'],
        },
        '_vendor.js': { file: 'assets/vendor-def.js' },
        'src/about.lazy.tsx': {
          file: 'assets/about-123.js',
          css: ['assets/about-123.css'],
          imports: ['src/entry-client.tsx', '_vendor.js', '_card.js'],
        },
        '_card.js': { file: 'assets/card-456.js', css: ['assets/card.css'] },
      },
      'src/entry-client.tsx',
      '/',
      { '/about': 'src/about.lazy.tsx', '/gone': 'src/gone.lazy.tsx' }
    );
    expect(routed.routes['/about']).toEqual({
      css: ['/assets/about-123.css', '/assets/card.css'],
      preloads: ['/assets/about-123.js', '/assets/card-456.js'],
    });
    expect(routed.routes['/gone']).toBeUndefined();
  });
});

describe('createRenderer', () => {
  it('renders the document with head, assets and dehydrated data', async () => {
    const res = await get('/about');
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain('<title>About</title>');
    expect(html).toContain('href="https://example.org/about"');
    expect(html).toContain('href="/assets/entry-abc.css"');
    expect(html).toContain('src="/assets/entry-abc.js"');
    expect(html).toContain('<h1>About page</h1>');
  });

  it('renders loader data', async () => {
    expect(await (await get('/posts/known')).text()).toContain(
      '<h1>Post known</h1>'
    );
  });

  it('answers unmatched paths and notFound() loaders with 404', async () => {
    expect((await get('/nope')).status).toBe(404);
    expect((await get('/posts/unknown')).status).toBe(404);
  });
});

describe('prerender', () => {
  it('writes each path and a 404 page', async () => {
    const outDir = mkdtempSync(join(tmpdir(), 'ssg-'));
    const pages = await prerender({
      render,
      paths: ['/about'],
      outDir,
      origin: 'https://example.org',
      notFoundPath: '/404',
    });
    expect(pages.map((p) => [p.file, p.status])).toEqual([
      ['about/index.html', 200],
      ['404.html', 404],
    ]);
    expect(readFileSync(join(outDir, 'about/index.html'), 'utf8')).toContain(
      'About page'
    );
  });

  it('refuses to write a page that does not render', async () => {
    const outDir = mkdtempSync(join(tmpdir(), 'ssg-'));
    await expect(
      prerender({
        render,
        paths: ['/posts/unknown'],
        outDir,
        origin: 'https://example.org',
      })
    ).rejects.toThrow('404');
  });

  it('lists static paths and maps them to files', () => {
    expect(staticPaths(createRouter({ routeTree }).routesByPath)).toEqual([
      '/about',
    ]);
    expect(fileForPath('/')).toBe('index.html');
    expect(fileForPath('/blog/hello/')).toBe('blog/hello/index.html');
  });
});

describe('lazyRouteIds', () => {
  it('reads the ids a module declares with createLazyRoute', () => {
    const code = `export const A = createLazyRoute('/_site/signin')({});
export const B = createLazyRoute("/dashboard/")({ component: X });`;
    expect(lazyRouteIds(code)).toEqual(['/_site/signin', '/dashboard/']);
  });
});

describe('lazyRouteMap', () => {
  it("keys a route to its chunk as Vite's manifest does, shared chunks too", () => {
    const code: Record<string, string> = {
      '/app/src/routes/home.lazy.tsx': `createLazyRoute('/_site/')({})`,
      '/app/src/routes/editor.lazy.tsx': `createLazyRoute('/dashboard/editor')({})`,
    };
    const routes = lazyRouteMap(
      [
        {
          fileName: 'assets/home.lazy-a1.js',
          facadeModuleId: '/app/src/routes/home.lazy.tsx',
          moduleIds: ['/app/src/routes/home.lazy.tsx'],
        },
        // The editor's modules are shared with another dynamic import.
        {
          fileName: 'assets/editor.lazy-b2.js',
          facadeModuleId: null,
          moduleIds: ['/app/src/routes/editor.lazy.tsx', '/pkg/Form.tsx'],
        },
        {
          fileName: 'assets/vendor-c3.js',
          facadeModuleId: null,
          moduleIds: ['/pkg/react.js'],
        },
      ],
      '/app',
      (id) => code[id] ?? ''
    );
    expect(routes).toEqual({
      '/_site/': 'src/routes/home.lazy.tsx',
      '/dashboard/editor': '_editor.lazy-b2.js',
    });
  });
});
