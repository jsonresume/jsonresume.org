import type { Paper } from './policy.ts';

/** A sheet's width in CSS px, to lay a page out at before measuring it. */
export const paperWidth = (paper: Paper) => (paper === 'letter' ? 816 : 794);

/**
 * Keeps a resume's headings with what follows them when it is printed, so a
 * page doesn't end on a job title, a date line or a section name whose text
 * is on the next page. Runs in the page (`page.evaluate`) after it is laid
 * out at the paper's width, so it uses nothing outside its own body.
 *
 * A heading is any block under 120px tall with under 120 characters of text
 * and something after it. It gets `break-after: avoid-page`, and so does the
 * first item of a list of three or more, so a heading takes at least two
 * items with it. A theme's own break rules are left alone, and Chromium may
 * still break there when nothing earlier will do (or in grid and flex
 * layouts, where it ignores the hint).
 *
 * Across every theme, printing a long resume (2026-12-08): stranded headings
 * 154 → 96, pages +1.4%. Also keeping short blocks whole cost 3–5% more
 * pages and stranded no fewer.
 */
export const keepHeadingsWithText = (): number => {
  let kept = 0;
  for (const el of Array.from(document.body.querySelectorAll('*'))) {
    if (!(el instanceof HTMLElement) || !el.nextElementSibling) continue;
    const style = getComputedStyle(el);
    if (style.breakAfter !== 'auto') continue;
    if (['inline', 'contents', 'none'].includes(style.display)) continue;
    if (style.position === 'absolute' || style.position === 'fixed') continue;
    const height = el.getBoundingClientRect().height;
    if (height === 0 && el.tagName !== 'HR') continue;
    const list = el.parentElement?.children.length ?? 0;
    const heading =
      el.tagName !== 'LI' &&
      height < 120 &&
      (el.textContent ?? '').replace(/\s+/g, ' ').trim().length < 120;
    const first = el.tagName === 'LI' && !el.previousElementSibling && list > 2;
    if (heading || first) {
      el.style.breakAfter = 'avoid-page';
      kept += 1;
    }
  }
  return kept;
};
