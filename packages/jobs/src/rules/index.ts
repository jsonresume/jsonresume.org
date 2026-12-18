import { Option } from 'effect';
import type { Posting } from '../posting';
import { postParagraphs } from '../postText';
import { REGIONS } from '../regions';
import { remoteOf } from './remote';
import { companyAndTitle, hiringIn, roleInBody } from './title';
import { employmentOf, ROLE, segmentsOf, seniorityOf } from './header';
import { applyIn } from './apply';
import { annualPay, isPay, payInText } from './pay';
import { placesIn } from './place';
import { skillsIn } from './skills';

/**
 * A job post read by rules alone, for when the model account refuses work
 * (out of credit from 2026-12-13): the header line, a list of places, pay
 * and skill names. It never guesses: what it can't read stays null, empty
 * or "unspecified", and responsibilities and qualifications are left for
 * the model. None when the post isn't hiring.
 */
export const readPost = (html: string): Option.Option<Posting> => {
  const paragraphs = postParagraphs(html);
  const [header = '', ...body] = paragraphs;
  const text = paragraphs.join('\n');
  const segments = segmentsOf(header);
  if (!hiring(header, segments, text)) return Option.none();

  const { company, title, onlyRole } = companyAndTitle(segments);
  const role =
    title ?? roleInBody(body) ?? hiringIn(header) ?? onlyRole ?? 'Open roles';
  // Roles ("AI/ML Developer") aren't places, though "ML" is Mali's code;
  // else each segment that names a role and a listed place ("Interns,
  // Zurich, Switzerland", "Tokyo, Japan (no visa support)") gives its first
  // city, or its first country.
  const office = segments
    .filter((s) => !ROLE.test(s))
    .map((s) => placesIn(s))
    .find((p) => p.length > 0);
  const withRoles = segments
    .slice(1)
    .filter((s) => ROLE.test(s))
    .flatMap((s) => {
      const p = placesIn(s, false);
      const first = p.find((x) => x.city !== null) ?? p[0];
      return first ? [first] : [];
    });
  const places = office ?? withRoles;
  // "On-site US, San Francisco": the city says more than the country.
  const place = places.find((p) => p.city !== null) ?? places[0];
  // "Flash Firmware (US only)" among roles is where, not an office.
  const remote = remoteOf(
    header,
    text,
    office || place?.city ? place?.countryCode ?? null : null
  );
  // Offices in several countries ("SF, NYC or Toronto") have no one
  // country, as the model reads them: none, so nobody is told it's not open
  // to them. Only cities count (a bare "PT" (part-time) or "Georgia" after
  // Atlanta isn't an office), or roles in several ("Engineer (US) |
  // Designer (UK)"). Remote within one country (not "EU"): that is the
  // job's country.
  const several =
    new Set(
      places.filter((p) => p.city !== null || !office).map((p) => p.countryCode)
    ).size > 1;
  const [only] = remote.remoteRegions;
  const countryCode = several
    ? null
    : place?.countryCode ??
      (remote.remoteRegions.length === 1 &&
      only &&
      /^[A-Z]{2}$/.test(only) &&
      !REGIONS.has(only.toLowerCase())
        ? only
        : null);
  const pay = segments.find(isPay) ?? payInText(body.join('\n'));
  return Option.some({
    title: role,
    company,
    summary: summaryOf(body, header),
    city: place?.city ?? null,
    region: place?.region ?? null,
    countryCode,
    ...remote,
    seniority: seniorityOf(role, text, header),
    employmentType: employmentOf(header, text),
    salary: pay,
    ...(pay ? annualPay(pay) : { salaryMin: null, salaryMax: null }),
    visa: visaOf(text),
    equity: equityOf(segments),
    skills: skillsIn(text),
    responsibilities: [],
    qualifications: [],
    apply: applyIn(text),
  });
};

const hiring = (header: string, segments: string[], text: string) => {
  if (/^\s*(?:seeking work|looking for work|available for)/i.test(header))
    return false;
  return (
    segments.length > 1 ||
    ROLE.test(text.slice(0, 600)) ||
    /\bhiring\b|\bjoin us\b|we(?:'re| are) looking/i.test(text)
  );
};

/** The post's first sentences, up to about 300 characters. */
const summaryOf = (body: ReadonlyArray<string>, header: string) => {
  const prose = body.find((p) => p.length > 40) ?? header;
  const sentences = prose.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) ?? [prose];
  let out = '';
  for (const s of sentences) {
    if (out && (out + s).length > 300) break;
    out += s;
  }
  return out.trim().slice(0, 400);
};

const visaOf = (text: string): Posting['visa'] =>
  /\b(?:no|not|cannot|can't|unable to|don't|do not|won't)\b[^.]{0,40}\b(?:visa|sponsor)/i.test(
    text
  )
    ? 'no'
    : /\bvisa sponsorship\b|\bsponsor(?:s|ing)? (?:visas?|h-?1b)|\bwill sponsor\b/i.test(
        text
      )
    ? 'yes'
    : 'unspecified';

/** The header's equity clause ("+ 0.5%–1% equity"), when it is short. */
const equityOf = (segments: ReadonlyArray<string>) => {
  for (const s of segments)
    for (const part of s.split(/\s\+\s|,\s/))
      if (/\bequity\b/i.test(part) && part.trim().length <= 40)
        return part.trim();
  return null;
};
