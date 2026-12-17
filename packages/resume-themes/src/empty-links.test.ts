import { describe, expect, it } from 'vitest';
import { withoutEmptyLinks } from './empty-links.ts';

describe('withoutEmptyLinks', () => {
  it.each([
    ['<a href="">Site</a>'],
    ["<a href=''>Site</a>"],
    ['<a href="  ">Site</a>'],
    ['<a class="x" href="mailto:">Site</a>'],
    ['<a href="tel: ">Site</a>'],
    ['<a href="https://" target="_blank">Site</a>'],
    ['<a href= target="_blank" class="u">Site</a>'],
    ['<a href=>Site</a>'],
    ['<A HREF="">Site</A >'],
  ])('makes %s plain text', (link) => {
    expect(withoutEmptyLinks(`<p>${link}</p>`)).toBe('<p>Site</p>');
  });

  it.each([
    ['<a href="https://ada.dev">Site</a>'],
    ['<a href=https://ada.dev target="_blank">Site</a>'],
    ['<a href="mailto:ada@example.com">Site</a>'],
    ['<a href="#work">Site</a>'],
    ['<a href=/about>Site</a>'],
    ['<a href=?page=2 class="u">Site</a>'],
    ['<a href="cv.pdf">Site</a>'],
    ['<a href="files/cv.pdf">Site</a>'],
    ['<a href="ada.dev">Site</a>'],
    ['<a href="https://ada.dev/my cv.pdf">Site</a>'],
    ['<a href="javascript:void(0)">Site</a>'],
    ['<a href="?tab=work">Site</a>'],
    ['<a href="www.ada.dev/my cv.pdf">Site</a>'],
    ['<a href="ada.dev/a,b">Site</a>'],
    ['<a id="top">Site</a>'],
    ['<a data-href="" href="/x">Site</a>'],
  ])('leaves %s as it is', (link) => {
    expect(withoutEmptyLinks(link)).toBe(link);
  });

  it.each([
    ['<a href="IEEE Trans. 4.5, paper, code">Site</a>'],
    ['<a href="Website">Site</a>'],
    ['<a href="[Your link]">Site</a>'],
    ['<a href="-">Site</a>'],
    ['<a href="2019">Site</a>'],
    ['<a href=LinkedIn target="_blank">Site</a>'],
    ["<a class='x' href=' ada.dev, ada.io '>Site</a>"],
  ])('makes %s, a link to text, plain text', (link) => {
    expect(withoutEmptyLinks(`<p>${link}</p>`)).toBe('<p>Site</p>');
  });

  it('keeps what an empty link wraps, and the links around it', () => {
    expect(
      withoutEmptyLinks(
        '<a href="mailto:"><i class="fa"></i> Email</a> <a href="https://a.b">A</a>'
      )
    ).toBe('<i class="fa"></i> Email <a href="https://a.b">A</a>');
  });
});
