import { loadPosts } from '@repo/content/documents';
import { blogFeed } from '@repo/content/feed';

export const FEED_PATH = '/blog/feed.xml';

/** Where feed readers look for a site's feed; each redirects to ours. */
const GUESSES = [
  '/feed',
  '/feed.xml',
  '/rss',
  '/rss.xml',
  '/atom.xml',
  '/blog/feed',
  '/blog/rss',
  '/blog/rss.xml',
  '/blog/feed.rss',
  '/blog/atom.xml',
];

/**
 * The blog's Atom feed at /blog/feed.xml, built once from the posts, and
 * a redirect to it from the paths feed readers guess: a reader polled
 * /blog/feed 114 times in November, and /feed, /rss.xml and the rest, all
 * 404s.
 */
export const blogFeedRoutes = (site: string) => {
  const origin = site.replace(/\/$/, '') || 'https://jsonresume.org';
  let xml: Promise<string> | undefined;
  const feed = async () =>
    new Response(
      await (xml ??= loadPosts().then((posts) => blogFeed(origin, posts))),
      {
        headers: {
          'content-type': 'application/atom+xml; charset=utf-8',
          'access-control-allow-origin': '*',
          'cache-control': 'public, max-age=3600',
        },
      }
    );
  const moved = async () =>
    new Response(null, { status: 301, headers: { location: FEED_PATH } });
  return [
    { path: FEED_PATH, fetch: feed },
    ...GUESSES.map((path) => ({ path, fetch: moved })),
  ];
};
