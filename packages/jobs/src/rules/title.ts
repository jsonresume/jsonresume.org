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
  const title =
    plain.filter((s) => ROLE.test(s)).find((s) => s !== company) ?? null;
  return { company, title };
};

const NOUNS =
  'Engineer|Developer|Designer|Scientist|Manager|Architect|Researcher|Analyst|Director|Recruiter|Lead|Head of [A-Z][\\w&]+|Founding [A-Z][\\w]+';

/** A body line that opens with a role: "- Senior Full-Stack Engineer (Las Vegas)", ">> Staff Engineer | Remote", "Head of Engineering — Own…". */
const ROLE_LINE = new RegExp(
  `^(?:(?:[-*•–>]+|\\d{1,2}[.)])\\s*)?((?:[A-Za-z][\\w+#/.&-]*\\s+){0,5}?(?:${NOUNS})s?(?:,\\s[A-Z][\\w+#/. -]{2,30}?)?)(?=\\s*(?:[:—(|[]|\\s-\\s|https?:|$))`,
  'i'
);

const HIRING_FOR = new RegExp(
  `\\b(?:hiring|looking for|seeking)\\s+(?:for\\s+)?(?:\\d+\\s+|an?\\s+|our\\s+(?:first\\s+)?)?((?:[A-Za-z][\\w+#/.-]*\\s+){0,4}?(?:${NOUNS})s?)\\b`,
  'gi'
);

/** Words that make "hiring someone who is an engineer" a sentence, not a role; one word ("a lead") is too little. */
const NOT_ROLE =
  /\b(?:who|is|are|the|to|with|and|you|in|at|across|that|for|of|on)\b/i;

/** "senior engineers" as a title: "Senior Engineer". */
const asTitle = (phrase: string) =>
  phrase.replace(/s$/, '').replace(/\b[a-z]/g, (c) => c.toUpperCase());

/** A role the post's text names, when its header names none. */
export const roleInBody = (body: ReadonlyArray<string>): string | undefined => {
  // A paragraph often lists roles one to a line.
  for (const line of body.flatMap((p) => p.split('\n'))) {
    const role = ROLE_LINE.exec(line.trim())?.[1]?.trim();
    if (role && role.split(' ').length <= 8) return role;
  }
  for (const [, phrase = ''] of body.join(' ').matchAll(HIRING_FOR))
    if (!NOT_ROLE.test(phrase) && phrase.trim().includes(' '))
      return asTitle(phrase.trim());
  return undefined;
};
