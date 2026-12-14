import { describe, expect, it } from 'vitest';
import { servedAssets } from './cdn';
import { webFontLinks } from './webFontLoader';

// As jsonresume-theme-elegant@1.16.1 writes it.
const ELEGANT = `<script>WebFontConfig = {
  google: { families: [ 'Lato:300,400,700:latin' ] }
};
(function() {
  var wf = document.createElement('script');
  wf.src = ('https:' == document.location.protocol ? 'https' : 'http') +
    '://ajax.googleapis.com/ajax/libs/webfont/1/webfont.js';
  wf.type = 'text/javascript';
  wf.async = 'true';
  var s = document.getElementsByTagName('script')[0];
  s.parentNode.insertBefore(wf, s);
})();</script>`;

describe('webFontLinks', () => {
  it("swaps elegant's loader for the stylesheet it would load", () => {
    expect(webFontLinks(`<p>a</p>${ELEGANT}<p>b</p>`)).toBe(
      '<p>a</p><link rel="stylesheet" href="https://fonts.googleapis.com/css?family=Lato:300,400,700&amp;subset=latin&amp;display=swap"><p>b</p>'
    );
  });

  it('joins several families and their subsets', () => {
    const html = ELEGANT.replace(
      "'Lato:300,400,700:latin'",
      '\'Open Sans:400,600:latin,latin-ext\', "Roboto"'
    );
    expect(webFontLinks(html)).toBe(
      '<link rel="stylesheet" href="https://fonts.googleapis.com/css?family=Open+Sans:400,600|Roboto&amp;subset=latin,latin-ext&amp;display=swap">'
    );
  });

  it('leaves loaders it cannot read, and other scripts, alone', () => {
    const odd = ELEGANT.replace("'Lato:300,400,700:latin'", "'Lato<b>'");
    const other = '<script>WebFontConfig = { typekit: { id: "x" } };</script>';
    expect(webFontLinks(odd)).toBe(odd);
    expect(webFontLinks(other)).toBe(other);
  });

  it('is served from this site with everything else', () => {
    expect(servedAssets(ELEGANT)).toBe(
      '<link rel="stylesheet" href="/_cdn/fonts.googleapis.com/css?family=Lato:300,400,700&amp;subset=latin&amp;display=swap">'
    );
  });
});
