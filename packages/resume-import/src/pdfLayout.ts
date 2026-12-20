/**
 * A PDF page's text in reading order. PDFs store text in the order it was
 * drawn, which for a sidebar layout can put the sidebar's list in the
 * middle of the work history. Text is put back together by where it sits:
 * lines by their baseline, and two columns one after the other.
 */

/** A run of text as PDF.js gives it; x and y are its baseline's start. */
export type TextItem = {
  readonly str: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

const right = (item: TextItem) => item.x + item.width;
const chars = (items: ReadonlyArray<TextItem>) =>
  items.reduce((n, item) => n + item.str.trim().length, 0);

/** Items on one baseline, left to right, with spaces where there are gaps. */
const lineText = (items: ReadonlyArray<TextItem>) => {
  const sorted = [...items].sort((a, b) => a.x - b.x);
  return sorted
    .reduce((text, item, i) => {
      const before = sorted[i - 1];
      const gap = before ? item.x - right(before) : 0;
      const spaced =
        before !== undefined &&
        gap > Math.max(item.height, 1) * 0.15 &&
        !/\s$/.test(text) &&
        !/^\s/.test(item.str);
      return text + (spaced ? ' ' : '') + item.str;
    }, '')
    .trim();
};

/** Lines top to bottom: items whose baselines are within half a line. */
const linesOf = (items: ReadonlyArray<TextItem>): string[] => {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: TextItem[][] = [];
  for (const item of sorted) {
    const line = lines[lines.length - 1];
    const first = line?.[0];
    const near =
      first !== undefined &&
      Math.abs(first.y - item.y) <= Math.min(first.height, item.height) / 2;
    if (line && near) line.push(item);
    else lines.push([item]);
  }
  return lines.map(lineText).filter((line) => line.length > 0);
};

type Split = {
  readonly above: TextItem[];
  readonly left: TextItem[];
  readonly right: TextItem[];
  readonly below: TextItem[];
  readonly band: number;
};

const top = (items: ReadonlyArray<TextItem>) =>
  Math.max(...items.map((i) => i.y + i.height));
const bottom = (items: ReadonlyArray<TextItem>) =>
  Math.min(...items.map((i) => i.y));

/**
 * The page split at x into two columns, or undefined when it isn't one:
 * both sides need a fifth of the text and lines of their own, and no text
 * may cross x where the columns sit side by side (right-aligned dates
 * beside full-width lines stay one column). Text crossing x above or below
 * the columns is a header or a footer.
 */
const splitAt = (
  items: ReadonlyArray<TextItem>,
  x: number
): Split | undefined => {
  const left = items.filter((i) => right(i) <= x + 1);
  const rest = items.filter((i) => i.x >= x - 1);
  const across = items.filter((i) => right(i) > x + 1 && i.x < x - 1);
  const all = chars(items);
  if (chars(left) < all / 5 || chars(rest) < all / 5) return undefined;
  if (linesOf(left).length < 4 || linesOf(rest).length < 4) return undefined;
  const high = Math.min(top(left), top(rest));
  const low = Math.max(bottom(left), bottom(rest));
  if (high - low <= 0) return undefined;
  const inside = (i: TextItem) => i.y + i.height > low && i.y < high;
  if (across.some(inside)) return undefined;
  return {
    above: across.filter((i) => i.y >= high),
    left,
    right: rest,
    below: across.filter((i) => i.y + i.height <= low),
    band: high - low,
  };
};

/** The two columns that sit side by side the longest, if there are two. */
const columns = (items: ReadonlyArray<TextItem>): Split | undefined => {
  const starts = [...new Set(items.map((i) => Math.round(i.x)))];
  return starts
    .map((x) => splitAt(items, x))
    .reduce<Split | undefined>(
      (best, split) =>
        split !== undefined && (best === undefined || split.band > best.band)
          ? split
          : best,
      undefined
    );
};

/** A page's lines: a header, then the left column, the right, a footer. */
export const pageLines = (page: ReadonlyArray<TextItem>): string[] => {
  const items = page.filter((i) => i.str.trim().length > 0);
  const split = columns(items);
  if (split === undefined) return linesOf(items);
  return [
    ...linesOf(split.above),
    ...linesOf(split.left),
    ...linesOf(split.right),
    ...linesOf(split.below),
  ];
};
