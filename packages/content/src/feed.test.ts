import { BlogPost } from '@repo/domain';
import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { loadPosts } from './documents';
import { blogFeed } from './feed';

describe('blogFeed', () => {
  it('lists every post, newest first, with a summary and link', async () => {
    const posts = await loadPosts();
    const xml = blogFeed('https://jsonresume.org', posts);
    expect(xml.match(/<entry>/g)).toHaveLength(posts.length);
    const first = posts[0];
    expect(first).toBeDefined();
    expect(xml).toContain(`<updated>${first?.date}T00:00:00Z</updated>`);
    expect(xml).toContain(
      `<link href="https://jsonresume.org/blog/${first?.slug}"/>`
    );
    expect(xml).not.toMatch(/<summary><\/summary>/);
  });

  it('escapes what XML would read as markup', () => {
    const post = Schema.decodeUnknownSync(BlogPost)({
      slug: 'a',
      title: 'Tags & <angles>',
      date: '2026-12-01',
      author: 'A "B"',
      body: 'First [link](/x) & more.\n\nSecond.',
    });
    const xml = blogFeed('https://jsonresume.org', [post]);
    expect(xml).toContain('<title>Tags &amp; &lt;angles&gt;</title>');
    expect(xml).toContain('<name>A &quot;B&quot;</name>');
    expect(xml).toContain('<summary>First link &amp; more.</summary>');
  });
});
