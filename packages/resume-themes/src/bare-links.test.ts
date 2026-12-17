import { describe, expect, it } from 'vitest';
import { withLinkSchemes } from './bare-links.ts';

describe('withLinkSchemes', () => {
  it.each([
    [
      '<a href="www.linkedin.com/in/ada">',
      '<a href="https://www.linkedin.com/in/ada">',
    ],
    [
      '<a class="u" href="github.com/ada" target="_blank">',
      '<a class="u" href="https://github.com/ada" target="_blank">',
    ],
    ["<a href='ada.dev'>", "<a href='https://ada.dev'>"],
    ['<a href=" ada.co.uk/about ">', '<a href="https://ada.co.uk/about">'],
    [
      '<a href=www.ada.dev target="_blank">',
      '<a href=https://www.ada.dev target="_blank">',
    ],
    ['<A HREF="Ada.Dev?x=1">', '<A HREF="https://Ada.Dev?x=1">'],
    ['<a href="ada.dev:8080/cv">', '<a href="https://ada.dev:8080/cv">'],
  ])('gives %s a scheme', (from, to) => {
    expect(withLinkSchemes(`${from}Ada</a>`)).toBe(`${to}Ada</a>`);
  });

  it.each([
    ['<a href="https://ada.dev">'],
    ['<a href="http://ada.dev">'],
    ['<a href="//ada.dev">'],
    ['<a href="mailto:ada@example.com">'],
    ['<a href="tel:+44.20.7946">'],
    ['<a href="#work">'],
    ['<a href="/about">'],
    ['<a href="cv.pdf">'],
    ['<a href="index.html#top">'],
    ['<a href="resume.json">'],
    ['<a href="">'],
    ['<a href="localhost:3000">'],
    ['<a data-href="ada.dev" href="/x">'],
    ['<link href="style.css">'],
    ['<area href="ada.dev">'],
  ])('leaves %s as it is', (tag) => {
    expect(withLinkSchemes(`${tag}Ada</a>`)).toBe(`${tag}Ada</a>`);
  });

  it.each([
    ['<a href="ada@example.com">', '<a href="mailto:ada@example.com">'],
    ["<a href=' a.l+cv@ex.co.uk '>", "<a href='mailto:a.l+cv@ex.co.uk'>"],
    ['<a href=ada@example.com>', '<a href=mailto:ada@example.com>'],
  ])('gives the email address %s mailto:', (from, to) => {
    expect(withLinkSchemes(`${from}Ada</a>`)).toBe(`${to}Ada</a>`);
  });

  it.each([
    ['<a href="ada@example">'],
    ['<a href="mailto:ada@example.com">'],
    ['<a href="logo@2x.png">'],
  ])('leaves %s as it is', (tag) => {
    expect(withLinkSchemes(`${tag}Ada</a>`)).toBe(`${tag}Ada</a>`);
  });

  it('keeps the text shown as written', () => {
    expect(withLinkSchemes('<a href="ada.dev">ada.dev</a>')).toBe(
      '<a href="https://ada.dev">ada.dev</a>'
    );
  });
});
