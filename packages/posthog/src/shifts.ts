/**
 * Which element moved when a page shifts. PostHog's web vitals give a CLS
 * score but not its cause, and some shifts (on /schema at desktop widths)
 * never happen in a test browser. This reports the largest shift's element
 * once a page load has shifted enough to matter, so the field data names it.
 */

/** What Chromium reports for one layout shift (not in TypeScript's DOM types). */
interface ShiftSource {
  node?: Node | null;
  previousRect: DOMRectReadOnly;
  currentRect: DOMRectReadOnly;
}
interface LayoutShift {
  value: number;
  startTime: number;
  hadRecentInput: boolean;
  sources: ReadonlyArray<ShiftSource>;
}

const isShift = (entry: unknown): entry is LayoutShift =>
  typeof entry === 'object' &&
  entry !== null &&
  'value' in entry &&
  'sources' in entry &&
  'hadRecentInput' in entry;

/** Google's line between a good CLS and one that needs work. */
export const NOTICEABLE = 0.1;

/**
 * Where an element sits from <body>: each step its tag and place among its
 * siblings ("div:0>main:1>section:2"). Only the page's own structure, never
 * its text, so a resume's words are never sent.
 */
export const placeOf = (node: Element): string => {
  const steps: string[] = [];
  let at: Element | null = node;
  while (at && at.tagName !== 'BODY' && steps.length < 12) {
    const parent: Element | null = at.parentElement;
    const index = parent ? Array.from(parent.children).indexOf(at) : 0;
    steps.unshift(`${at.tagName.toLowerCase()}:${index}`);
    at = parent;
  }
  return steps.join('>');
};

export interface ShiftReport {
  [key: string]: string | number | null;
  /** All shifts without recent input added up, and the largest one. */
  cls: number;
  largest: number;
  /** Milliseconds after the page started loading that the largest came. */
  at: number;
  /** The path when it came (a client-side navigation can change it). */
  path: string;
  /** How far down the page was scrolled then, and how the page was opened
   * ("navigate", "reload", "back_forward"): a reload restores the scroll. */
  scrollY: number;
  navigation: string | null;
  /** How many elements moved in the largest shift. */
  sources: number;
  /** The element that moved most in view (else the biggest): where it
   * sits and its class names. A box taller than the screen looks the same
   * before and after, so the largest alone can hide what moved. */
  place: string | null;
  className: string | null;
  /** That element's top and height before and after, in CSS pixels. */
  topBefore: number;
  topAfter: number;
  heightBefore: number;
  heightAfter: number;
}

const area = (r: DOMRectReadOnly) => r.width * r.height;
const moved = (s: ShiftSource) =>
  Math.abs(s.currentRect.y - s.previousRect.y) +
  Math.abs(s.currentRect.x - s.previousRect.x) +
  Math.abs(s.currentRect.height - s.previousRect.height);

/** A shift as kept: Chromium's entry, and where the page was then. */
export type SeenShift = LayoutShift & { path: string; scrollY: number };
const round = (n: number, places: number) =>
  Math.round(n * 10 ** places) / 10 ** places;

/** The report for a page load's shifts, or null when they add up to little. */
export const reportOf = (
  shifts: ReadonlyArray<SeenShift>,
  navigation: string | null = null
): ShiftReport | null => {
  const counted = shifts.filter((s) => !s.hadRecentInput);
  const cls = counted.reduce((sum, s) => sum + s.value, 0);
  const largest = counted.reduce<SeenShift | null>(
    (big, s) => (big && big.value >= s.value ? big : s),
    null
  );
  if (!largest || cls < NOTICEABLE) return null;
  const source = [...largest.sources].sort(
    (a, b) => moved(b) - moved(a) || area(b.currentRect) - area(a.currentRect)
  )[0];
  const node = source?.node;
  const element =
    node && node.nodeType === 1 && 'tagName' in node ? (node as Element) : null;
  return {
    cls: round(cls, 4),
    largest: round(largest.value, 4),
    at: Math.round(largest.startTime),
    path: largest.path,
    scrollY: Math.round(largest.scrollY),
    navigation,
    sources: largest.sources.length,
    place: element ? placeOf(element) : null,
    className: element
      ? String(element.getAttribute('class') ?? '').slice(0, 80) || null
      : null,
    topBefore: Math.round(source?.previousRect.y ?? 0),
    topAfter: Math.round(source?.currentRect.y ?? 0),
    heightBefore: Math.round(source?.previousRect.height ?? 0),
    heightAfter: Math.round(source?.currentRect.height ?? 0),
  };
};

/**
 * Watches this page load's layout shifts and calls `send` once, when the
 * page is first hidden (as web vitals report CLS), if they were noticeable.
 * Browsers without layout-shift entries (Safari, Firefox) do nothing.
 */
export function watchShifts(send: (report: ShiftReport) => void) {
  if (
    typeof PerformanceObserver === 'undefined' ||
    !PerformanceObserver.supportedEntryTypes?.includes('layout-shift')
  )
    return;
  const shifts: SeenShift[] = [];
  const keep = (entries: ReadonlyArray<PerformanceEntry>) => {
    for (const entry of entries)
      if (isShift(entry))
        shifts.push({
          value: entry.value,
          startTime: entry.startTime,
          hadRecentInput: entry.hadRecentInput,
          sources: entry.sources,
          path: window.location.pathname,
          scrollY: window.scrollY,
        });
  };
  const observer = new PerformanceObserver((list) => keep(list.getEntries()));
  observer.observe({ type: 'layout-shift', buffered: true });
  const hidden = () => {
    if (document.visibilityState !== 'hidden') return;
    document.removeEventListener('visibilitychange', hidden);
    keep(observer.takeRecords());
    observer.disconnect();
    const [opened] = performance.getEntriesByType('navigation');
    const report = reportOf(
      shifts,
      opened && 'type' in opened ? String(opened.type) : null
    );
    if (report) send(report);
  };
  document.addEventListener('visibilitychange', hidden);
}
