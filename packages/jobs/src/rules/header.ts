import type { EmploymentType, Seniority } from '@repo/api';
import { isPay } from './pay';
import { placeIn } from './place';
import { HYBRID, OFFICE, REMOTE } from './remote';

/**
 * A "Who is hiring?" header line: "Company | Role | Place | REMOTE (US) |
 * Full-time | $150K–$200K | https://…", in any order. Each segment is read
 * for what it says; whatever says nothing else is the company and the role.
 */
export const segmentsOf = (header: string): string[] =>
  header
    .split(/\s*[|•\n]\s*/)
    .map((s) => s.trim())
    .filter((s) => s !== '' && s.length <= 160);

export const URL_ONLY =
  /^(?:https?:\/\/\S+|(?:www\.)?[\w-]+(?:\.[\w-]+)+(?:\/\S*)?)$/i;
const TYPES =
  /\b(?:full[- ]?time|part[- ]?time|contract(?:or)?|freelance|intern(?:ship)?s?|1099|w-?2|permanent|co-?founder|fte|salaried)\b/i;
const VISA = /\bvisa\b|\bsponsor/i;

/** Nouns that make a segment a role, not a company. */
export const ROLE =
  /\b(?:engineers?|developers?|designers?|scientists?|managers?|architects?|directors?|analysts?|researchers?|sre|devops|cto|cfo|coo|vp|head of|recruiters?|specialists?|consultants?|administrators?|technicians?|interns?|mts|programmers?|writers?|account executives?|ae|leads?|founding|sales|marketing|operations|support|associates?|officers?|coordinators?|strategists?|advocates?|editors?|accountants?|counsel|tutors?|assistants?|representatives?|generalists?|hackers?|(?:pen(?:etration)?|qa|software|market research) testers?|appointment setters?|closers?\s*\/\s*setters?|sysadmins?|technical co-?founders?|members? of technical staff|staff|roles|positions|swe|sde|ml|full[- ]?stack|front[- ]?end|back[- ]?end)\b/i;

export const isMeta = (s: string) =>
  URL_ONLY.test(s) ||
  isPay(s) ||
  VISA.test(s) ||
  ((REMOTE.test(s) || OFFICE.test(s) || HYBRID.test(s) || TYPES.test(s)) &&
    !ROLE.test(s)) ||
  // A place in brackets doesn't make "Flowstate (London, UK)" less a company.
  (placeIn(s.replace(/\([^)]*\)/g, ' ')) !== undefined && !ROLE.test(s));

/** The job's terms, from the header first, then the post. */
export const employmentOf = (header: string, text: string): EmploymentType => {
  for (const t of [header, text]) {
    if (/\bco-?founder\b/i.test(t)) return 'cofounder';
    if (/\bintern(?:ship)?s?\b/i.test(t)) return 'internship';
    if (/\b(?:contract(?:or)?|freelance|1099)\b/i.test(t)) return 'contract';
    if (/\bfull[- ]?time\b|\bpermanent\b|\bfte\b/i.test(t)) return 'full_time';
    if (/\bpart[- ]?time\b/i.test(t)) return 'part_time';
  }
  return 'unspecified';
};

/**
 * The level a title names; else what the post asks for: 5+ years reads as
 * senior, fewer as mid, and a founding role as senior (as the model read
 * 52 of 78 founding titles to 2026-12-13).
 */
export const seniorityOf = (
  title: string,
  text = '',
  header = ''
): Seniority => {
  const named = levelIn(title);
  if (named !== 'unspecified') return named;
  // "Acme | Senior Engineers | Remote": the level is in a role segment of
  // the header, not the role read; never a company ("Principal Financial").
  const inHeader = levelIn(
    header
      .split(/[|•\n]/)
      .filter((s) => ROLE.test(s))
      .join(' | ')
  );
  if (inHeader !== 'unspecified') return inHeader;
  const years = Number(/(\d{1,2})\+?\s*(?:years|yrs)/i.exec(text)?.[1] ?? 0);
  if (years >= 5 || /\bfounding\b/i.test(title)) return 'senior';
  return years > 0 ? 'mid' : 'unspecified';
};

// "Lead", "Director" or "Engineering Manager" lead people; a "Senior
// Product Manager" is read as senior, as the model read 11 of 16 senior
// manager titles to 2026-12-16 (and 32 of 66 lead titles as leads).
const LEADS = /\b(?:head of|director|vp|chief|cto|engineering manager|em)\b/i;
// "Lead Platform Engineer", "Tech Lead": a lead role, never "Lead Bank",
// "Lead Generation" or "we lead the market".
const LEAD =
  /\blead\s+(?:[\w+#/&-]+\s+){0,3}(?:engineers?|developers?|designers?|scientists?|architects?|swes?|sres?|researchers?|analysts?|programmers?|consultants?|managers?)\b/i;
const X_LEAD = /\b[A-Z][\w-]*\s+Lead\b(?!\s+(?:[a-z]|Gen))/;
const SENIOR = /\b(?:senior|sr\.?)\b/i;

const levelIn = (title: string): Seniority =>
  /\bintern(?:s|ships?)?\b/i.test(title)
    ? 'intern'
    : /\b(?:junior|jr\.?|entry[- ]level|graduate|new grad)\b/i.test(title)
    ? 'junior'
    : /\b(?:staff|principal|distinguished)\b/i.test(title)
    ? 'staff_plus'
    : LEADS.test(title) || LEAD.test(title) || X_LEAD.test(title)
    ? 'lead_management'
    : SENIOR.test(title)
    ? 'senior'
    : /\bmanager\b/i.test(title)
    ? 'lead_management'
    : 'unspecified';
