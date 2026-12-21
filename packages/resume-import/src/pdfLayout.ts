/**
 * A PDF page's text in reading order. PDFs store text in the order it was
 * drawn, which for a sidebar layout can put the sidebar's list in the
 * middle of the work history. Text is put back together by where it sits:
 * lines by their baseline, and two columns one after the other.
 */
import {
  MARKER,
  blank,
  linesOf,
  right,
  type Placed,
  type TextItem,
} from './pdfLines';
import { prominent } from './pdfHeader';

export type { TextItem } from './pdfLines';

const chars = (items: ReadonlyArray<TextItem>) =>
  items.reduce((n, item) => n + item.str.trim().length, 0);

/** Two columns split at x, between a header's roof and a footer's floor. */
type Split = {
  readonly x: number;
  readonly roof: number;
  readonly floor: number;
  readonly band: number;
};

const baselines = (items: ReadonlyArray<TextItem>) =>
  new Set(items.map((i) => Math.round(i.y))).size;
const top = (items: ReadonlyArray<TextItem>) =>
  items.reduce((most, i) => Math.max(most, i.y + i.height), -Infinity);
const bottom = (items: ReadonlyArray<TextItem>) =>
  items.reduce((least, i) => Math.min(least, i.y), Infinity);

/**
 * The page split at x into two columns, or undefined when it isn't one:
 * both sides need a fifth of the text and lines of their own, and no text
 * may cross x where the columns sit side by side (right-aligned dates
 * beside full-width lines stay one column). Text crossing x above or below
 * the columns is a header or a footer.
 */
const splitAt = (
  items: ReadonlyArray<Placed>,
  x: number
): Split | undefined => {
  const left = items.filter((i) => right(i) <= x + 1);
  const rest = items.filter((i) => i.x >= x - 1);
  const across = items.filter((i) => right(i) > x + 1 && i.x < x - 1);
  const all = chars(items);
  if (chars(left) < all / 5 || chars(rest) < all / 5) return undefined;
  if (baselines(left) < 4 || baselines(rest) < 4) return undefined;
  const high = Math.min(top(left), top(rest));
  const low = Math.max(bottom(left), bottom(rest));
  if (high - low <= 0) return undefined;
  const inside = (i: Placed) => i.y + i.height > low && i.y < high;
  if (across.some(inside)) return undefined;
  // Dates or numbers in a margin sit on their entry's baseline: a margin,
  // not a column (a sidebar's lines fall between the main column's).
  const levels = new Set(rest.filter(inside).map((r) => Math.round(r.y)));
  const level = (i: Placed) =>
    [-2, -1, 0, 1, 2].some((d) => levels.has(Math.round(i.y) + d));
  const beside = left.filter(inside);
  if (beside.filter(level).length * 2 >= beside.length) return undefined;
  // The header ends at the lowest line that crosses x above the columns,
  // the footer starts at the highest below them; the rest is a column's.
  const roof = bottom(across.filter((i) => i.y >= high));
  const floor = top(across.filter((i) => i.y + i.height <= low));
  return { x, roof, floor, band: high - low };
};

/**
 * Where a column could start: where three or more lines start (a PDF that
 * draws each letter apart has thousands of item positions, but few).
 */
const starts = (items: ReadonlyArray<Placed>) => {
  const counts = new Map<number, number>();
  items.forEach((item, i) => {
    const before = items[i - 1];
    const starting =
      before === undefined || Math.abs(before.y - item.y) > item.height / 2;
    const x = Math.round(item.x);
    if (starting) counts.set(x, (counts.get(x) ?? 0) + 1);
  });
  return [...counts]
    .filter(([, n]) => n >= 3)
    .map(([x]) => x)
    .slice(0, 100);
};

/** The two columns that sit side by side the longest, if there are two. */
const columns = (items: ReadonlyArray<Placed>): Split | undefined =>
  starts(items)
    .map((x) => splitAt(items, x))
    .reduce<Split | undefined>(
      (best, split) =>
        split !== undefined && (best === undefined || split.band > best.band)
          ? split
          : best,
      undefined
    );

/**
 * The same text drawn again on top of itself, a shadow or a fake bold
 * ("Rachel Thompson" twice, 2 points apart): read once.
 */
const overprint = () => {
  const seen = new Map<string, TextItem[]>();
  return (item: TextItem) => {
    const twins = seen.get(item.str) ?? [];
    const again = twins.some(
      (t) => Math.abs(t.x - item.x) <= 2 && Math.abs(t.y - item.y) <= 2
    );
    twins.push(item);
    seen.set(item.str, twins);
    // Not a letter or a marker: a PDF may draw "•" or "a" twice there.
    return again && item.str.trim().length > 1;
  };
};

/** Lines in reading order: a header, the left column, the right, a footer. */
const ordered = (items: ReadonlyArray<Placed>): string[] => {
  const split = columns(items);
  if (split === undefined) return linesOf(items, true);
  const { x, roof, floor } = split;
  const between = items.filter((i) => i.y < roof && i.y + i.height > floor);
  // By where an item starts. A list marker just left of x, alone on its
  // baseline on the left, is the right column's, drawn before its item
  // (a dash ending a left line, "2019 –", stays left).
  const words = new Set(
    between
      .filter((i) => i.x < x - 1 && !MARKER.test(i.str.trim()))
      .map((i) => Math.round(i.y))
  );
  const alone = (i: Placed) =>
    [-1, 0, 1].every((d) => !words.has(Math.round(i.y) + d));
  const lefts = (i: Placed) =>
    i.x < x - 1 &&
    !(
      MARKER.test(i.str.trim()) &&
      i.x >= x - Math.max(i.height, 1) * 2 &&
      alone(i)
    );
  return [
    ...linesOf(items.filter((i) => i.y >= roof)),
    ...linesOf(between.filter(lefts), true),
    ...linesOf(
      between.filter((i) => !lefts(i)),
      true
    ),
    ...linesOf(items.filter((i) => i.y + i.height <= floor)),
  ];
};

/**
 * A page's lines in reading order; on the first page, the name and its
 * headline first (pdfHeader.ts).
 */
export const pageLines = (
  page: ReadonlyArray<TextItem>,
  first = false
): string[] => {
  const repeated = overprint();
  const items = page.flatMap((item, order): Placed[] =>
    blank(item) || repeated(item)
      ? []
      : [{ ...item, order, space: /\s$/.test(page[order - 1]?.str ?? '') }]
  );
  const lead = first ? prominent(items) : [];
  const moved = new Set(lead.map((i) => i.order));
  return [
    // In the order prominent gives them: the name left to right, then its
    // headline.
    ...linesOf(lead.map((item, order) => ({ ...item, order }))),
    ...ordered(items.filter((i) => !moved.has(i.order))),
  ];
};
