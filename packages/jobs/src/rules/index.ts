import { Option } from 'effect';
import type { Posting } from '../posting';
import { postParagraphs } from '../postText';
import { remoteOf } from './remote';
import { companyAndTitle, hiringIn, roleInBody } from './title';
import { employmentOf, ROLE, segmentsOf, seniorityOf } from './header';
import { applyIn } from './apply';
import { annualPay, isPay, payInText } from './pay';
import { placeIn } from './place';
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
  // Roles ("AI/ML Developer") aren't places, though "ML" is Mali's code.
  const place = segments
    .filter((s) => !ROLE.test(s))
    .map(placeIn)
    .find((p) => p !== undefined);
  const remote = remoteOf(header, text, place?.countryCode ?? null);
  // Remote within one country: that is the job's country, as the model reads it.
  const [only] = remote.remoteRegions;
  const countryCode =
    place?.countryCode ??
    (remote.remoteRegions.length === 1 && only && /^[A-Z]{2}$/.test(only)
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
