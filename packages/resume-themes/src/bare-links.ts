/** An `<a>` tag's href, quoted or not: what comes before it, and its value. */
const HREF = /(<a\b[^>]*?\shref=)(?:(["'])([^"']*)\2|([^\s"'>]+))/gi;

/** A web address written without its scheme: `www.ada.dev`, `github.com/ada`. */
export const BARE = /^(?:www\.)?(?:[a-z0-9-]+\.)+[a-z]{2,24}(?:[/?#:]|$)/i;

/** An email address written without `mailto:`. */
const EMAIL = /^[^\s@/:?#]+@[^\s@/:?#]+\.[a-z]{2,24}$/i;

/** A file next to the page (`cv.pdf`, `index.html`), not a site. */
const FILE =
  /^[^/?#]*\.(?:html?|php|aspx?|pdf|json|css|js|png|jpe?g|gif|svg|webp|txt|md|xml|ya?ml|docx?|zip)(?:[?#]|$)/i;

/**
 * Links to a site written without `https://`, given it. A resume's
 * `website` or `url` as "www.linkedin.com/in/ada" became a link to
 * jsonresume.org/www.linkedin.com/in/ada, a 404: about 100 of 4,061
 * resumes have one, and visitors followed them 400 times in two weeks
 * (2026-12-08). An email address as a url gets `mailto:` the same way
 * (a reference's email in kendall). Only the href changes; the text shown
 * stays as written.
 */
export const withLinkSchemes = (html: string) =>
  html.replace(
    HREF,
    (tag: string, start: string, quote = '', quoted = '', bare = '') => {
      const href = (quote ? quoted : bare).trim();
      if (EMAIL.test(href) && !FILE.test(href))
        return `${start}${quote}mailto:${href}${quote}`;
      return BARE.test(href) && !FILE.test(href)
        ? `${start}${quote}https://${href}${quote}`
        : tag;
    }
  );
