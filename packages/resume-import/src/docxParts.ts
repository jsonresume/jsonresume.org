import { strFromU8, unzipSync } from 'fflate';

/**
 * mammoth reads a Word document's body only: it skips headers and footers,
 * where many resume templates put the name and contact details, and text
 * boxes saved without the older VML copy beside them. This reads those
 * parts' text so it can be added around the body.
 */

const PART = /^word\/(document|header\d*|footer\d*)\.xml$/;

/** No part this size or bigger is read: a resume's are a few kilobytes. */
const MAX_PART_BYTES = 2_000_000;
/** Nor more than this in all, however many header parts there are. */
const MAX_TOTAL_BYTES = 4_000_000;

/** Page numbers: "3", "- 2 -", "Page 2", "Page 1 of 2", "1 / 2". */
const PAGE_NUMBER = /^[-–—\s]*(page\s*)?\d+(\s*(of|\/)\s*\d+)?[-–—\s]*$/i;
/** A line worth keeping has a letter or digit: not a lone icon glyph. */
const WORDY = /[\p{L}\p{N}]/u;

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

const decode = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos);/gi, (whole, name: string) => {
    if (!name.startsWith('#')) return ENTITIES[name.toLowerCase()] ?? whole;
    const code =
      name[1]?.toLowerCase() === 'x'
        ? parseInt(name.slice(2), 16)
        : parseInt(name.slice(1), 10);
    return Number.isInteger(code) && code >= 0 && code <= 0x10ffff
      ? String.fromCodePoint(code)
      : whole;
  });

/** One space-collapsed line per paragraph of WordprocessingML. */
export const paragraphs = (xml: string): string[] => {
  const lines: string[] = [];
  let line = '';
  const TOKEN =
    /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:(tab|br|cr)\b[^>]*\/>|<\/w:p>|<w:p[\s>]/g;
  const end = () => {
    // One push per line: spreading 100k line breaks overflows the stack.
    for (const l of line.split('\n')) {
      const tidy = l.replace(/\s+/g, ' ').trim();
      if (tidy) lines.push(tidy);
    }
    line = '';
  };
  for (const m of xml.matchAll(TOKEN)) {
    if (m[1] !== undefined) line += decode(m[1]);
    else if (m[2] !== undefined) line += m[2] === 'tab' ? ' ' : '\n';
    else end();
  }
  end();
  return lines;
};

/** The XML without comments, in one pass: an unclosed one ends it. */
const uncommented = (xml: string) => {
  let out = '';
  let from = 0;
  for (let at = xml.indexOf('<!--'); at >= 0; at = xml.indexOf('<!--', from)) {
    out += xml.slice(from, at);
    const end = xml.indexOf('-->', at + 4);
    if (end < 0) return out;
    from = end + 3;
  }
  return out + xml.slice(from);
};

const OPEN = '<w:txbxContent';
const CLOSE = '</w:txbxContent>';

/**
 * Text-box contents of the body, in document order. Each outermost box is
 * read whole, nested boxes with it. One pass: no regex backtracking over
 * unclosed boxes.
 */
const textBoxes = (raw: string) => {
  const xml = uncommented(raw);
  const lines: string[] = [];
  let open = xml.indexOf(OPEN);
  let close = xml.indexOf(CLOSE);
  let start = -1;
  let depth = 0;
  while (close >= 0) {
    if (open >= 0 && open < close) {
      if (depth === 0) start = open;
      depth += 1;
      open = xml.indexOf(OPEN, open + OPEN.length);
    } else {
      if (depth > 0) depth -= 1;
      if (depth === 0 && start >= 0) {
        for (const l of paragraphs(xml.slice(start, close))) lines.push(l);
        start = -1;
      }
      close = xml.indexOf(CLOSE, close + CLOSE.length);
    }
  }
  return lines;
};

const byNumber = (a: string, b: string) =>
  a.localeCompare(b, 'en', { numeric: true });

/**
 * The body text with what mammoth missed added: header lines before it,
 * text-box and footer lines after it. Lines already in the body, and page
 * numbers, are left out. A document that can't be unzipped is returned as
 * it is: mammoth already read it.
 */
export const withHeadersAndBoxes = (bytes: Uint8Array, body: string) => {
  let files: Record<string, Uint8Array>;
  let total = 0;
  try {
    files = unzipSync(bytes, {
      filter: (f) => {
        if (!PART.test(f.name) || f.originalSize >= MAX_PART_BYTES) {
          return false;
        }
        // The body is always read; the budget is for headers and footers.
        if (f.name === 'word/document.xml') return true;
        total += f.originalSize;
        return total <= MAX_TOTAL_BYTES;
      },
    });
  } catch {
    return body;
  }
  const seen = new Set(
    body.split('\n').map((l) => l.replace(/\s+/g, ' ').trim())
  );
  const fresh = (lines: ReadonlyArray<string>) =>
    lines.filter((l) => {
      if (seen.has(l) || PAGE_NUMBER.test(l) || !WORDY.test(l)) return false;
      seen.add(l);
      return true;
    });
  const names = Object.keys(files).sort(byNumber);
  const read = (kind: string) =>
    names
      .filter((n) => n.startsWith(`word/${kind}`))
      .flatMap((n) => {
        const file = files[n];
        return file ? paragraphs(uncommented(strFromU8(file))) : [];
      });
  const document = files['word/document.xml'];
  const headers = fresh(read('header'));
  const boxes = fresh(document ? textBoxes(strFromU8(document)) : []);
  const footers = fresh(read('footer'));
  return [...headers, body, ...boxes, ...footers]
    .filter((part) => part.length > 0)
    .join('\n');
};
