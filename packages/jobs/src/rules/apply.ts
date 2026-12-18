const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const URL = /https?:\/\/[^\s|<>"')]+/;
/** Application forms and job boards, where a post's link is how to apply. */
const FORM =
  /https?:\/\/\S*(?:ashbyhq|lever\.co|greenhouse|grnh\.se|workable|recruitee|breezy|bamboohr|myworkday|workdayjobs|paylocity|smartrecruiters|jobvite|rippling|teamtailor|personio|join\.com|wellfound|forms\.gle|docs\.google\.com\/forms|tally\.so|typeform|airtable\.com|notion\.site|\/\/ats\.|jobs\.|careers?\.|\/jobs|\/careers?|\/join|apply)\S*/i;
/** Links that are no place to apply: the thread itself, an image. */
const NOT_APPLY =
  /news\.ycombinator\.com|\.(?:png|jpe?g|gif|svg|webp)(?:$|[?#])/i;
/** A sentence that says how to apply. */
const HOW =
  /\b(?:apply|application|send|e-?mail|reach out|contact|get in touch|interested|resume|cv|dm|register)\b/i;

/** Without the sentence's end, or a bracket closing around the link. */
const clean = (s: string): string => {
  const trimmed = s.replace(/[.,;:!?'"]+$/, '');
  const unopened = /[)\]]$/.test(trimmed) && !/[([]/.test(trimmed);
  return unopened ? clean(trimmed.slice(0, -1)) : trimmed;
};

const AT =
  /([\w.+-]+)(?:\s*[[({<]\s*(?:at|the-at-mark-thing)\s*[\])}>]\s*| @ )(?=[\w-])/gi;
const DOT = new RegExp(
  String.raw`(@[\w.-]*[\w-])\s*[[({<]\s*(?:dot|the-period-thing)\s*[\])}>]\s*(?=[a-z])`,
  'gi'
);
/** "Apply @ acme.com", "say hi @ acme.io": words, not mailboxes. */
const NOT_MAILBOX =
  /^(?:apply|hi|hello|us|me|visit|find|join|reach|contact|email|see|here|look|check|ping|say|at|and|or)$/i;

/**
 * Addresses written to dodge scrapers, as the model read them:
 * "jobs [at] acme.com", "jobs (at) acme (dot) co (dot) uk", "jobs @ acme.com".
 * Never a word before a web address ("Apply @ jobs.acme.com/backend").
 * Each pass turns one "(dot)" after the "@" back into a dot.
 */
const unhide = (text: string) => {
  let out = text.replace(
    AT,
    (whole: string, name: string, at: number, all: string) =>
      NOT_MAILBOX.test(name) ||
      /^[\w-]+(?:(?:\.|\s*[[({<]\s*(?:dot|the-period-thing)\s*[\])}>]\s*)[\w-]+)*\//i.test(
        all.slice(at + whole.length)
      )
        ? whole
        : `${name}@`
  );
  for (let pass = 0; pass < 3; pass++) out = out.replace(DOT, '$1.');
  return out;
};

/**
 * Where to apply: the first form or job board link, else address, else
 * link, in a sentence that says how to apply (or the one after it); else a
 * form or job board link anywhere, else an address, else any link (the
 * company's site, as the model reads a post that gives nothing more).
 */
export const applyIn = (post: string): string | null => {
  const text = unhide(post);
  const sentences = text.split(/(?<=[.!?])\s+|\n+/);
  // "Apply here! https://…": a link opening the next sentence counts too.
  const how = sentences.filter(
    (sentence, i) =>
      HOW.test(sentence) ||
      (/^(?:https?:\/\/|[\w.+-]+@)/.test(sentence) &&
        HOW.test(sentences[i - 1] ?? ''))
  );
  const found =
    first(how, FORM, EMAIL, URL) ??
    FORM.exec(text) ??
    EMAIL.exec(text) ??
    [...text.matchAll(new RegExp(URL, 'g'))].find((m) => !NOT_APPLY.test(m[0]));
  return found ? clean(found[0]) : null;
};

/** The first sentence's match of the first pattern that matches it. */
const first = (
  sentences: ReadonlyArray<string>,
  ...patterns: ReadonlyArray<RegExp>
): RegExpExecArray | null => {
  for (const sentence of sentences)
    for (const pattern of patterns) {
      const found = pattern.exec(sentence);
      if (found) return found;
    }
  return null;
};
