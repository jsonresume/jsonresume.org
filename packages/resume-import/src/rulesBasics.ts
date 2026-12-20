/**
 * What the rules find above a resume's first heading, without a model: the
 * person's name, headline and contact details (the sections themselves are
 * found in rulesSections.ts).
 */

import { isPlaceWord, isPlace } from './rulesPlaces';

/** Words that make a line a job title ("Education & Outreach Manager"). */
export const TITLE =
  /\b(engineer|developer|manager|programmer|designer|analyst|nurse|teacher|director|lead|head|specialist|consultant|assistant|intern|officer|scientist|architect|accountant|associate|representative|coordinator|administrator|technician|writer|editor|chef|electrician|therapist|pharmacist|lawyer|paralegal|recruiter|advocate|founder|owner|president|vp|executive|supervisor|researcher|fellow|professor|lecturer|tutor|planner|auditor|controller|strategist|producer|physician|secretary|receptionist|clerk|mechanic|operator)\b/i;

const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/;
const PHONE = /\+?\(?\d[\d ().-]{6,}\d/;
const URL =
  /\b(https?:\/\/)?(www\.)?[\w-]+(\.[\w-]+)+\/[^\s|,;]*|\bhttps?:\/\/[^\s|,;]+/gi;

const isContact = (line: string) =>
  EMAIL.test(line) ||
  PHONE.test(line) ||
  /https?:\/\/|www\.|linkedin|github/i.test(line);

const PARTICLES = new Set(
  'de da del della der van von la le bin al dos du y'.split(' ')
);

/** A person's name: two to five capitalised words (particles aside), nothing else. */
export const looksLikeName = (line: string, headlines = false) => {
  // A document's own title, above the name.
  if (/^(curriculum vitae|r[eé]sum[eé]|cv)$/i.test(line)) return false;
  if (
    line.length > 50 ||
    !/^[\p{L}][\p{L}'’.-]*( [\p{L}][\p{L}'’.-]*){1,4}$/u.test(line)
  )
    return false;
  // "Engineering Manager", "Account Executive": a headline, not a name,
  // unless asked (a surname can be one: "Tom Head").
  if (!headlines && TITLE.test(line)) return false;
  const words = line.split(' ');
  const capitals = words.filter((w) => /^\p{Lu}/u.test(w)).length;
  return (
    capitals >= 2 &&
    words.every((w) => /^\p{Lu}/u.test(w) || PARTICLES.has(w.toLowerCase()))
  );
};

/** Words at the top of a resume that are never half a name. */
const NOT_NAMES =
  /^(resume|résumé|cv|curriculum|vitae|portfolio|contact|email|phone|profile|about|summary|skills|experience|education)$/i;

/**
 * "Rachel" over "Thompson": a name set large, a word to a line. Only when
 * no line is a whole name, and never "Python" / "Java" (a word that makes
 * no name), "London" / "UK" or "Resume" / "Jane".
 */
const splitName = (top: ReadonlyArray<string>) => {
  const word = (w: string | undefined) =>
    w !== undefined &&
    /^\p{Lu}[\p{L}'’.-]+$/u.test(w) &&
    !NOT_NAMES.test(w) &&
    !isPlaceWord(w) &&
    !TITLE.test(w);
  const at = top
    .slice(0, 4)
    .findIndex(
      (l, i) =>
        word(l) && word(top[i + 1]) && looksLikeName(`${l} ${top[i + 1] ?? ''}`)
    );
  return at < 0 ? undefined : { at: at + 1, name: `${top[at]} ${top[at + 1]}` };
};

/**
 * First parts of "X, Country" that aren't a city: "Remote", a company, a
 * school ("Imperial College", "University of Leeds"; "College Park" is a
 * city) or a degree.
 */
const NOT_A_CITY =
  /^(remote|hybrid|worldwide)$|\b(corp|inc|ltd|llc|gmbh|plc|group|bsc|ba|bs|msc|ma|ms|mba|phd|bachelor|master)\b|\b(college|university|school|institute|academy)$|^(university|college|school) of\b/i;

/** Name, headline, email, phone, website and profiles from the top lines. */
export const basicsOf = (top: ReadonlyArray<string>, all: string) => {
  const strict = top.findIndex((l) => looksLikeName(l));
  // A split name ("Rachel" / "Thompson") when no line is a whole name; a
  // line with a title word only when neither is there ("Tom Head").
  const split = strict < 0 ? splitName(top) : undefined;
  const one =
    strict >= 0 || split
      ? strict
      : top.findIndex((l) => looksLikeName(l, true));
  const nameAt = split?.at ?? one;
  const found = split?.name ?? (one >= 0 ? top[one] : undefined);
  const name = found;
  const label = (nameAt < 0 ? [] : top.slice(nameAt + 1)).find(
    (l) =>
      !isContact(l) &&
      // "Zurich, CH" under the name is where, not a headline.
      !(l.includes(',') && isPlace(l) && !TITLE.test(l)) &&
      l.length <= 80 &&
      !/\d{4}/.test(l) &&
      // The document's own title, even spaced out ("C U R R I C U L U M").
      !/^(curriculumvitae|r[eé]sum[eé]|cv\b)/i.test(l.replace(/\s+/g, ''))
  );
  const urls = [...(top.join(' ').match(URL) ?? [])].map((u) =>
    /^https?:/i.test(u) ? u : `https://${u}`
  );
  const profile = (network: string, host: RegExp) => {
    const url = urls.find((u) => host.test(u));
    return url ? [{ network, url }] : [];
  };
  // "London, UK" or "Madrid, ES tomas@…": what's left of a contact line.
  const contactCity = top
    .filter(isContact)
    .flatMap((l) =>
      l
        .replace(EMAIL, ' | ')
        .replace(PHONE, ' | ')
        .replace(URL, ' | ')
        .split(/\s*[|•·]\s*/)
    )
    .map((p) => p.trim())
    .find((p) => /^[\p{L} .'-]+(, [\p{L} .'-]+)*$/u.test(p) && p.length <= 40)
    ?.split(',')[0]
    ?.trim();
  // "Zurich, CH" on a line of its own, or beside a bar or a dot: not the
  // name or headline, "Remote", a company, school or degree.
  const placed = top
    .filter((l) => l !== name && l !== label)
    .flatMap((l) => l.split(/\s*[|•·/]\s*/))
    .map((p) => p.trim())
    .find(
      (p) =>
        p.includes(',') &&
        isPlace(p) &&
        !TITLE.test(p) &&
        !NOT_A_CITY.test(p.split(',')[0] ?? '')
    )
    ?.split(',')[0]
    ?.trim();
  const city = contactCity ?? placed;
  return {
    ...(name && { name }),
    ...(city && { location: { city } }),
    ...(label && { label }),
    ...(EMAIL.exec(all)?.[0] && { email: EMAIL.exec(all)?.[0] }),
    ...(PHONE.exec(top.join(' '))?.[0] && {
      phone: PHONE.exec(top.join(' '))?.[0]?.trim(),
    }),
    ...(urls.find((u) => !/linkedin|github/i.test(u)) && {
      url: urls.find((u) => !/linkedin|github/i.test(u)),
    }),
    profiles: [
      ...profile('LinkedIn', /linkedin\.com/i),
      ...profile('GitHub', /github\.com/i),
    ],
  };
};
