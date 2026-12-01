import type { BlogPost } from '@repo/domain';

const escape = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** The first paragraph of a post's Markdown, as plain text. */
const firstParagraph = (body: string) =>
  (body.split(/\n\s*\n/).find((p) => /^[A-Za-z]/.test(p.trim())) ?? '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * The blog as an Atom feed (RFC 4287), newest first: each post's title,
 * date, author, link and summary (its description, else its first
 * paragraph).
 */
export function blogFeed(site: string, posts: ReadonlyArray<BlogPost>) {
  const url = (path: string) => `${site}${path}`;
  const updated = posts[0]?.date ?? '1970-01-01';
  const entries = posts.map((post) => {
    const link = url(`/blog/${post.slug}`);
    const summary = post.description ?? firstParagraph(post.body);
    return [
      '  <entry>',
      `    <title>${escape(post.title)}</title>`,
      `    <link href="${escape(link)}"/>`,
      `    <id>${escape(link)}</id>`,
      `    <updated>${post.date}T00:00:00Z</updated>`,
      `    <author><name>${escape(post.author)}</name></author>`,
      `    <summary>${escape(summary)}</summary>`,
      '  </entry>',
    ].join('\n');
  });
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    '  <title>JSON Resume blog</title>',
    `  <link href="${escape(url('/blog'))}"/>`,
    `  <link rel="self" href="${escape(url('/blog/feed.xml'))}"/>`,
    `  <id>${escape(url('/blog'))}</id>`,
    `  <updated>${updated}T00:00:00Z</updated>`,
    ...entries,
    '</feed>',
    '',
  ].join('\n');
}
