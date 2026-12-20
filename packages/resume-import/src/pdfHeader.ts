/**
 * A resume's name is the largest text on its first page, and its headline
 * the next line drawn, larger than the body. A PDF may draw them anywhere
 * in its stream (after a sidebar, inside a banner mid-page): they go first.
 */
import type { Placed } from './pdfLines';
import { looksLikeName } from './rulesBasics';

const median = (values: ReadonlyArray<number>) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

/** Items on the first item's baseline. */
const sameLine = (items: ReadonlyArray<Placed>, first: Placed) =>
  items.filter((i) => Math.abs(i.y - first.y) <= first.height / 2);

/**
 * The name's items, and the headline's under it: only when one line is
 * plainly the largest (40% over the body), one run of words,
 * reads as a name (not "PROFILE", "Senior Engineer" or "98%") and sits in
 * the top fifth of the page's text.
 */
export const prominent = (items: ReadonlyArray<Placed>): Placed[] => {
  const body = median(items.map((i) => i.height));
  const tallest = items.reduce((most, i) => Math.max(most, i.height), 0);
  if (body <= 0 || tallest < body * 1.4) return [];
  const big = items.filter((i) => i.height >= tallest * 0.95);
  const first = big[0];
  if (first === undefined || sameLine(big, first).length !== big.length)
    return [];
  // One run of words: not "Rachel Thompson … Acme Corp" set alike.
  const words = [...big].sort((a, b) => a.x - b.x);
  const apart = words.some((w, i) => {
    const before = words[i - 1];
    return before !== undefined && w.x - (before.x + before.width) > w.height;
  });
  const name = words.map((i) => i.str.trim()).join(' ');
  const high = items.reduce((most, i) => Math.max(most, i.y), -Infinity);
  const low = items.reduce((least, i) => Math.min(least, i.y), Infinity);
  // The page's header: the top fifth (a big caption further down is not).
  const header = first.y >= high - (high - low) * 0.2;
  if (apart || !header || !looksLikeName(name)) return [];
  const last = big.reduce((most, i) => Math.max(most, i.order), 0);
  const after = items
    .filter((i) => i.order > last)
    .sort((a, b) => a.order - b.order);
  const next = after[0];
  const headline =
    next !== undefined &&
    next.height >= body * 1.2 &&
    next.height < tallest * 0.95 &&
    next.y < first.y
      ? sameLine(after, next).filter((i) => i.height >= body * 1.2)
      : [];
  // Left to right, whatever order the PDF drew a split name in.
  return [...words, ...headline];
};
