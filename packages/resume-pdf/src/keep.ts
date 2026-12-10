import type { Paper } from './policy.ts';

/** A sheet's width in CSS px, to lay a page out at before measuring it. */
export const paperWidth = (paper: Paper) => (paper === 'letter' ? 816 : 794);

/**
 * Keeps a resume's headings with what follows them when it is printed, so a
 * page doesn't end on a job title, a date line or a section name whose text
 * is on the next page. Runs in the page (`page.evaluate`) after it is laid
 * out at the paper's width, so it uses nothing outside its own body.
 *
 * A heading is a block under 120px tall with under 120 characters of text,
 * among the first three children of its parent, with something after it. It
 * gets `break-after: avoid-page`, and so does the first item of a list of
 * three or more, so a heading takes at least two items with it.
 *
 * Never marked: a theme's own break rules; sections, articles and lists, or
 * anything holding two headings (a short section chained to the next one
 * moved both to a new page); blocks side by side in a grid or flex row or
 * floated or holding floats, where Chromium can't break anyway; and runs past the third child (a list
 * of skill tags became one unbreakable block). Those left pages 70–90%
 * empty in some themes.
 *
 * Across every theme, printing a long resume (2026-12-08): stranded headings
 * 154 → 97, pages +0.4%, pages over 40% empty 12 → 11. Counting blocks
 * inside floated columns (2026-12-10): job titles in flat and pumpkin kept
 * with their text, no page count or empty space changed in any theme.
 */
export const keepHeadingsWithText = (): number => {
  // Floats lay out side by side too, and Chromium started an empty last
  // page keeping a block of floated skill tags with the next (kendall). Only
  // the block itself and its children count: blocks inside a floated column
  // (Bootstrap's col-sm-*, in flat and pumpkin) still keep with their text.
  const floats = (el: Element): boolean => {
    if (getComputedStyle(el).float !== 'none') return true;
    return Array.from(el.children).some(
      (child) => getComputedStyle(child).float !== 'none'
    );
  };
  const container =
    /^(SECTION|ARTICLE|MAIN|ASIDE|NAV|FOOTER|UL|OL|DL|TABLE|BODY)$/;
  let kept = 0;
  for (const el of Array.from(document.body.querySelectorAll('*'))) {
    if (!(el instanceof HTMLElement) || !el.nextElementSibling) continue;
    const style = getComputedStyle(el);
    if (style.breakAfter !== 'auto') continue;
    if (['inline', 'contents', 'none'].includes(style.display)) continue;
    if (style.position === 'absolute' || style.position === 'fixed') continue;
    const parent = el.parentElement;
    if (!parent || /grid|flex/.test(getComputedStyle(parent).display)) continue;
    if (floats(el)) continue;
    const height = el.getBoundingClientRect().height;
    if (height === 0 && el.tagName !== 'HR') continue;
    const place = Array.prototype.indexOf.call(parent.children, el);
    const first = el.tagName === 'LI' && place === 0;
    const heading =
      el.tagName !== 'LI' &&
      place < 3 &&
      height < 120 &&
      !container.test(el.tagName) &&
      el.querySelectorAll('h1, h2, h3, h4, h5, h6').length < 2 &&
      el.querySelector('section, article') === null &&
      (el.textContent ?? '').replace(/\s+/g, ' ').trim().length < 120;
    if (heading || (first && parent.children.length > 2)) {
      el.style.breakAfter = 'avoid-page';
      kept += 1;
    }
  }
  return kept;
};
