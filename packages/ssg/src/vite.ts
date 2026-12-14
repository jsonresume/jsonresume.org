import { basename, relative } from 'node:path';
import type { Plugin } from 'vite';

/** Where the client build records which module holds each lazy route. */
export const LAZY_ROUTES_FILE = '.vite/lazy-routes.json';

const LAZY_ROUTE = /createLazyRoute\(\s*(['"`])([^'"`]+)\1/g;

/** The route ids a module declares with createLazyRoute('<id>'). */
export const lazyRouteIds = (code: string) =>
  [...code.matchAll(LAZY_ROUTE)].flatMap((match) =>
    match[2] === undefined ? [] : [match[2]]
  );

/** What lazyRouteMap needs of an output chunk. */
export interface LazyChunk {
  fileName: string;
  facadeModuleId: string | null;
  moduleIds: ReadonlyArray<string>;
}

/**
 * Route id to manifest key for each `.lazy.tsx` module in `chunks`, keyed as
 * Vite's manifest keys the chunk that holds it: its facade's path, or
 * `_<file name>` for a shared chunk with none. A lazy route whose modules
 * another dynamic import also uses (the editor and its JSON pane) lands in
 * such a shared chunk; keyed by facade only, it was left out and its page
 * fetched its code only after the entry had run.
 */
export function lazyRouteMap(
  chunks: Iterable<LazyChunk>,
  root: string,
  codeOf: (moduleId: string) => string
) {
  const routes: Record<string, string> = {};
  for (const chunk of chunks) {
    const key = chunk.facadeModuleId
      ? relative(root, chunk.facadeModuleId)
      : `_${basename(chunk.fileName)}`;
    for (const id of chunk.moduleIds) {
      if (!id.endsWith('.lazy.tsx')) continue;
      for (const route of lazyRouteIds(codeOf(id))) routes[route] = key;
    }
  }
  return routes;
}

/**
 * Writes `.vite/lazy-routes.json` in the client build: each route id a
 * `.lazy.tsx` module declares, keyed to the chunk holding it as Vite's
 * manifest keys it. routerManifestFromVite takes it as `routes`, so a page's
 * HTML preloads its own chunk and stylesheets. Router types check the ids.
 */
export function lazyRoutes(): Plugin {
  let root = process.cwd();
  return {
    name: 'ssg-lazy-routes',
    apply: 'build',
    configResolved(config) {
      root = config.root;
    },
    generateBundle(_, bundle) {
      if (this.environment?.config.consumer === 'server') return;
      const chunks = Object.values(bundle).flatMap((chunk) =>
        chunk.type === 'chunk' ? [chunk] : []
      );
      const routes = lazyRouteMap(
        chunks,
        root,
        (id) => this.getModuleInfo(id)?.code ?? ''
      );
      this.emitFile({
        type: 'asset',
        fileName: LAZY_ROUTES_FILE,
        source: JSON.stringify(routes, null, 2),
      });
    },
  };
}
