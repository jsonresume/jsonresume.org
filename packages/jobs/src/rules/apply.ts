const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const URL = /https?:\/\/[^\s|<>"')]+/;
/** Application forms and job boards, where a post's link is how to apply. */
const FORM =
  /https?:\/\/\S*(?:ashbyhq|lever\.co|greenhouse|workable|recruitee|breezy|bamboohr|myworkday|workdayjobs|paylocity|smartrecruiters|jobvite|rippling|teamtailor|personio|join\.com|wellfound|forms\.gle|docs\.google\.com\/forms|tally\.so|typeform|airtable\.com|notion\.site|jobs\.|careers?\.|\/jobs|\/careers?|\/join|apply)\S*/i;
/** A sentence that says how to apply. */
const HOW =
  /\b(?:apply|application|send|e-?mail|reach out|contact|get in touch|interested|resume|cv|dm)\b/i;

const clean = (s: string) => s.replace(/[.,;:!?]+$/, '');

/**
 * Where to apply: the first link or address in a sentence that says how
 * to apply, else an application form or job board link, else an address.
 */
export const applyIn = (text: string): string | null => {
  for (const sentence of text.split(/(?<=[.!?])\s+|\n+/)) {
    if (!HOW.test(sentence)) continue;
    const found =
      FORM.exec(sentence) ?? EMAIL.exec(sentence) ?? URL.exec(sentence);
    if (found) return clean(found[0]);
  }
  const fallback = FORM.exec(text) ?? EMAIL.exec(text);
  return fallback ? clean(fallback[0]) : null;
};
