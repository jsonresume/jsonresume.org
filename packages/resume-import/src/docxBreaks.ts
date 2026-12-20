import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';

/**
 * mammoth's raw text drops a Word document's line breaks (Shift+Enter, or
 * a page or column break): "Accountant", a break, then "Greenline
 * Consulting" came out as "AccountantGreenline Consulting", and a job's
 * title, company and dates as one line the rules couldn't read. Each break
 * becomes a newline in the text before mammoth reads it.
 */

/** No body this size or bigger is rewritten: a resume's is a few hundred KB. */
const MAX_BODY_BYTES = 2_000_000;
/** Nor a document whose parts add up to more: it is read as it is. */
const MAX_TOTAL_BYTES = 30_000_000;

const BREAK = /<w:(?:br|cr)\b[^>]*\/>/;
const NEWLINE = '<w:t xml:space="preserve">\n</w:t>';

/** The document with every break in its body as a newline of text. */
export const withLineBreaks = (bytes: Uint8Array): Uint8Array => {
  try {
    let total = 0;
    const files = unzipSync(bytes, {
      filter: (f) => {
        total += f.originalSize;
        return total <= MAX_TOTAL_BYTES;
      },
    });
    const body = files['word/document.xml'];
    if (total > MAX_TOTAL_BYTES || !body || body.length >= MAX_BODY_BYTES)
      return bytes;
    const xml = strFromU8(body);
    if (!BREAK.test(xml)) return bytes;
    const out: Zippable = { ...files };
    out['word/document.xml'] = strToU8(
      xml.replace(new RegExp(BREAK, 'g'), NEWLINE)
    );
    return zipSync(out, { level: 0 });
  } catch {
    return bytes;
  }
};
