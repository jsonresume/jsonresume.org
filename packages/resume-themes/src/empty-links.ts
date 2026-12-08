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

/**
 * Links to nothing, made plain text. Twelve themes link a resume's url,
 * email or phone whether it holds one or not, so an empty field became a
 * link back to the same page, to a blank email, or (minyma, unquoted) to a
 * 404 at /target=%22_blank%22. 61 of 254 resumes on kendall alone have an
 * empty one. Found by rendering every theme with them empty (2026-12-08).
 * What the link wraps is kept.
 */
export const withoutEmptyLinks = (html: string) =>
  html.replace(LINK, (link: string, attributes: string, inner: string) =>
    EMPTY_HREF.test(` ${attributes}`) ? inner : link
  );
