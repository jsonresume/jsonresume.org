import { BARE } from './bare-links.ts';

/** A link and what it wraps. Links can't nest, so the next `</a>` is its own. */
const LINK = /<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi;

/**
 * An href with nothing to go to: `href=""`, blank, a bare `mailto:`,
 * `tel:` or `https://`, or `href=` with no value before the next attribute
 * or the tag's end, which browsers read as the next attribute
 * (`href= target="_blank"` links to a page called `target="_blank"`).
 */
const EMPTY_HREF =
  /\shref=(?:(["'])\s*(?:mailto:|tel:|https?:\/\/)?\s*\1|(?=\s*\/?\s*$|\s+[\w-]+=))/i;

/** An href's value, quoted or not. */
const HREF = /\shref=(?:(["'])([^"']*)\1|([^\s"'>]+))/i;

/**
 * Text written where a url goes: a citation as a publication's url, "Website"
 * or "[Your link]" as a profile's. It has spaces, commas or brackets, or is
 * one word with no dot, slash, colon, # or ?, and no scheme. A site written
 * without its scheme (`www.ada.dev/my cv.pdf`) is an address: withLinkSchemes
 * gives it one. Relative to the
 * page it is a 404 on jsonresume.org and nothing in a download. 27 of 4,175
 * resumes have one; visitors followed them ~150 times a week (2026-12-17).
 */
const isText = (href: string) => {
  const value = href.trim();
  if (
    value === '' ||
    /^(?:[a-z][\w+.-]*:|[/#?])/i.test(value) ||
    BARE.test(value)
  )
    return false;
  return /[\s,[\]<>]/.test(value) || !/[./:#?]/.test(value);
};

const linksToText = (attributes: string) => {
  const href = HREF.exec(` ${attributes}`);
  return href !== null && isText(href[2] ?? href[3] ?? '');
};

/**
 * Links to nothing, and links to text, made plain text. Twelve themes link a resume's url,
 * email or phone whether it holds one or not, so an empty field became a
 * link back to the same page, to a blank email, or (minyma, unquoted) to a
 * 404 at /target=%22_blank%22. 61 of 254 resumes on kendall alone have an
 * empty one. Found by rendering every theme with them empty (2026-12-08).
 * What the link wraps is kept.
 */
export const withoutEmptyLinks = (html: string) =>
  html.replace(LINK, (link: string, attributes: string, inner: string) =>
    EMPTY_HREF.test(` ${attributes}`) || linksToText(attributes) ? inner : link
  );
