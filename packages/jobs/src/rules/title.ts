import { isMeta, ROLE, URL_ONLY } from './header';
import { placeIn } from './place';

/** A site's name for a company: "lokker.com" is Lokker, "www.acme.io/jobs" Acme. */
const siteName = (segment: string) => {
  const host =
    segment
      .replace(/^https?:\/\//i, '')
      .replace(/^www\./i, '')
      .split(/[/?#]/)[0] ?? '';
  const name = host.split('.')[0] ?? '';
  return name ? name.charAt(0).toUpperCase() + name.slice(1) : '';
};

/** "Flowstate (London, UK)" is Flowstate: the brackets say where it is. */
const withoutPlace = (name: string) =>
  name.replace(/\s*\(([^)]*)\)/g, (all, inside: string) =>
    placeIn(inside) ? '' : all
  );

/** A title, not "Open roles (remote):", a sentence or a run-on header. */
const TITLE_LIKE = (s: string) =>
  s.length <= 60 &&
  s.split(/\s+/).length <= 8 &&
  !/\b(?:roles|positions|openings|hiring|is|are|we)\b|[.:!?]$/i.test(s);

/**
 * The company and the role, from the header segments that are neither a
 * place, pay, terms nor a link. Without a plain segment for the company,
 * a bare domain names it ("Lokker.com | Data Scientist").
 */
export const companyAndTitle = (segments: ReadonlyArray<string>) => {
  const plain = segments.filter((s) => !isMeta(s));
  const named = plain.find((s) => !ROLE.test(s));
  const site = segments.find(
    (s) =>
      URL_ONLY.test(s) &&
      !/\//.test(s.replace(/^https?:\/\//i, '').replace(/\/$/, ''))
  );
  const company = withoutPlace(
    named ?? (site ? siteName(site) : plain[0] ?? '')
  );
  const roles = plain.filter((s) => ROLE.test(s));
  const title = roles.find((s) => s !== company) ?? null;
  // "Senior Engineer, Frontend | New York": the role is all the header
  // names, so it stood in for the company too. Used when the body names none.
  const sole = named === undefined && !site ? roles[0] : undefined;
  const onlyRole =
    sole !== undefined && TITLE_LIKE(sole) && ROLE_NOUN.test(sole)
      ? sole
      : null;
  return { company, title, onlyRole };
};

const NOUNS =
  'Engineer|Developer|Designer|Scientist|Manager|Architect|Researcher|Analyst|Director|Recruiter|Lead|Tester|Specialist|Consultant|Technician|SWE|SRE|Head of [A-Z][\\w&]+|Founding [A-Z][\\w]+';

/** A body line that opens with a role: "- Senior Full-Stack Engineer (Las Vegas)", ">> Staff Engineer | Remote", "Head of Engineering — Own…". */
const ROLE_LINE = new RegExp(
  `^(?:(?:[-*•–>]+|\\d{1,2}[.)])\\s*)?((?:(?:[A-Za-z][\\w+#/.&-]*|&)\\s+){0,5}?(?:${NOUNS})s?(?:,\\s[A-Z][\\w+#/. -]{2,30}?)?)(?=\\s*(?:[:—(|[]|\\s-\\s|https?:|$))`,
  'i'
);

/** Words that open a sentence, not a role: "No recruiters.", "Hiring engineers." */
const OPENER =
  /^(?:no|not|hiring|seeking|looking|we|our|any|all|only|please|thanks)\b/i;

/** A role's own noun: the header's ROLE words also name companies ("Writer", "B2B support platform"). */
const ROLE_NOUN = new RegExp(`\\b(?:${NOUNS})s?\\b`, 'i');

/** A line that opens with a short role and a full stop: "Software engineer. Insurance space." */
const ROLE_DOT = new RegExp(
  `^((?:[A-Za-z][\\w+#/&-]*\\s+){0,4}?(?:${NOUNS})s?)\\.(?:\\s|$)`,
  'i'
);

const HIRING_FOR = new RegExp(
  `\\b(?:hiring:?|looking for|seeking)\\s+(?:for\\s+)?(?:\\d+\\s+|an?\\s+|our\\s+(?:first\\s+)?)?((?:[A-Za-z][\\w+#/.-]*\\s+){0,4}?(?:${NOUNS})s?)\\b`,
  'gi'
);

/** Words that make "hiring someone who is an engineer" a sentence, not a role. */
const NOT_ROLE =
  /\b(?:who|is|are|the|to|with|and|you|in|at|across|that|for|on)\b/i;

/** Lower-case words a role may carry ("hiring senior backend engineers"). */
const MODIFIERS = new Set(
  `senior staff principal junior lead founding first software backend back-end
  frontend front-end full-stack fullstack full stack platform data ml ai machine
  learning product mobile ios android infrastructure devops security site
  reliability qa test cloud embedded systems research applied forward deployed
  solutions sales marketing growth design ux ui web game graphics hardware
  firmware robotics python go golang rust java typescript javascript react
  ruby rails node experienced head of part-time remote computer vision`.split(
    /\s+/
  )
);
const ONE_WORD_NOUNS = NOUNS.split('|')
  .filter((n) => !n.includes(' '))
  .join('|');
const NOUN_WORD = new RegExp(`^(?:${ONE_WORD_NOUNS})s?$`, 'i');
const PLURAL = new RegExp(`\\b(${ONE_WORD_NOUNS})s$`, 'i');

/** Not "we are not hiring…", "we stopped hiring…". */
const NEGATED = /(?:\bnot|n't|\bno longer|\bstopped|\bnever)\s+(?:\w+\s+)?$/i;

/** A role, not a sentence: one word ("a lead") is too little. */
const isRole = (phrase: string) => {
  const words = phrase.split(/\s+/);
  return (
    words.length > 1 &&
    !NOT_ROLE.test(phrase) &&
    words.every(
      (w) =>
        /^[A-Z]/.test(w) || MODIFIERS.has(w.toLowerCase()) || NOUN_WORD.test(w)
    )
  );
};

/** Left lower-case inside a title ("Head of Engineering"). */
const SMALL = new Set(['of', 'and', 'for']);

/** "senior engineers" as a title: "Senior Engineer"; "iOS" stays. */
const asTitle = (phrase: string) =>
  phrase
    .replace(PLURAL, '$1')
    .replace(/\b[a-z]+\b/g, (w) =>
      SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)
    )
    .replace(/^[a-z]/, (c) => c.toUpperCase());

/** A role the post's text names, when its header names none. */
export const roleInBody = (body: ReadonlyArray<string>): string | undefined => {
  // A paragraph often lists roles one to a line.
  for (const line of body.flatMap((p) => p.split('\n'))) {
    const role = ROLE_LINE.exec(line.trim())?.[1]?.trim();
    if (role && role.split(' ').length <= 8) return role;
  }
  const hired = hiringIn(body.join(' '));
  if (hired) return hired;
  // Last, as a sign-off line ("No recruiters.") has the same shape.
  for (const line of body.flatMap((p) => p.split('\n'))) {
    const short = ROLE_DOT.exec(line.trim())?.[1]?.trim();
    if (short && isRole(short) && !OPENER.test(short)) return asTitle(short);
  }
  return undefined;
};

/** "… is hiring senior backend engineers", "Hiring: Forward Deployed Engineer". */
export const hiringIn = (text: string): string | undefined => {
  for (const match of text.matchAll(HIRING_FOR)) {
    const phrase = (match[1] ?? '').trim();
    const before = text.slice(Math.max(0, match.index - 25), match.index);
    if (isRole(phrase) && !NEGATED.test(before)) return asTitle(phrase);
  }
  return undefined;
};
