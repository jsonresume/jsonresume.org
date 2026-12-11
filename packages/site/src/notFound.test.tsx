import { RegistryProvider } from '@effect/atom-react';
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { NotFoundPage } from './pages/NotFoundPage';
import { renderWithRouter } from './test/renderWithRouter';

vi.mock('@repo/posthog/browser', () => ({ track: vi.fn() }));

describe('NotFoundPage', () => {
  it('names no username in the HTML the server sends for every missing page', async () => {
    // 404.html is rendered once, at /404, and served for every missing path:
    // what it says must not depend on the path, or hydration breaks (#418).
    const router = createRouter({
      routeTree: createRootRoute({ component: () => <NotFoundPage /> }),
      history: createMemoryHistory({ initialEntries: ['/404'] }),
    });
    await router.load();
    const html = renderToString(
      <RegistryProvider>
        <RouterProvider router={router} />
      </RegistryProvider>
    );
    expect(html).toContain('Page not found');
    expect(html).not.toContain('Looking for');
    expect(html).not.toContain('value="404"');
  });

  it('points a path that looks like a person at their resume, once in the browser', async () => {
    await renderWithRouter(<NotFoundPage />, '/thomasdavis');
    expect(
      await screen.findByText('Looking for @thomasdavis?')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('searchbox', { name: 'Search resumes' })
    ).toHaveValue('thomasdavis');
  });
});
