import { describe, expect, it } from 'vitest';
import { blogFeedRoutes, FEED_PATH } from './blogFeed';

const routes = blogFeedRoutes('https://jsonresume.org');
const at = (path: string) => routes.find((r) => r.path === path);

describe('blogFeedRoutes', () => {
  it('serves the blog as Atom', async () => {
    const response = await at(FEED_PATH)?.fetch();
    expect(response?.headers.get('content-type')).toContain(
      'application/atom+xml'
    );
    const xml = (await response?.text()) ?? '';
    expect(xml).toContain('<feed xmlns="http://www.w3.org/2005/Atom">');
    expect(xml).toContain('https://jsonresume.org/blog/');
  });

  it('sends the paths feed readers guess to it', async () => {
    for (const path of ['/feed', '/blog/feed', '/rss.xml']) {
      const response = await at(path)?.fetch();
      expect(response?.status, path).toBe(301);
      expect(response?.headers.get('location'), path).toBe(FEED_PATH);
    }
  });
});
