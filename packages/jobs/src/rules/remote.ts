import type { RemoteScope } from '@repo/api';
import { EVERYWHERE, REGIONS, countryCodeOf } from '../regions';
import { placeIn } from './place';

export const REMOTE = /\bremote\b|\bwfh\b|\bdistributed\b/i;
export const OFFICE = /\bon-?site\b|\bon site\b|\bin[- ](?:office|person)\b/i;
export const HYBRID =
  /\bhybrid\b|\bpart(?:ly)? remote\b|\b\d(?:\s?[-–]\s?\d)?\+? days?\b[^|]{0,30}\b(?:office|on-?site|in person)|\b(?:office|on-?site)[^|]{0,20}\b\d(?:\s?[-–]\s?\d)? days?\b/i;

const TZ =
  /\b(?:UTC|GMT|CET|CEST|EET|WET|BST|EST|EDT|CST|CDT|MST|MDT|PST|PDT|ET|PT|CT|MT|IST|AEST|JST)(?:\s?[+±-]\s?\d{1,2}(?::?\d{2})?)?(?:\s?(?:to|-|–)\s?(?:UTC|GMT)?\s?[+±-]?\s?\d{1,2})?\b/g;

/** Words around a remote region that aren't one. */
const FILLER =
  /\b(?:remote|fully|full|only|based|preferred|friendly|time ?zones?|ok|possible|first|work|from|anywhere in|in|the|citizens?|citizenship|residents?|required)\b|\d+%|[()[\]]/gi;

/** Regions a piece of text names: codes, or names posts use ("EU"). */
const regionsIn = (text: string): string[] | 'everywhere' => {
  const found: string[] = [];
  for (const raw of text
    .replace(TZ, ' ')
    .split(/,|\/|;|&|\bor\b|\band\b|\s[-–—]\s|\s\+\s|-based|\s-\s?/i)) {
    const piece = raw.replace(FILLER, ' ').replace(/\s+/g, ' ').trim();
    const lower = piece.toLowerCase();
    if (!piece) continue;
    if (EVERYWHERE.has(lower)) return 'everywhere';
    const code = countryCodeOf(piece);
    if (code) found.push(code);
    else if (REGIONS.has(lower)) found.push(piece);
  }
  return found;
};

/**
 * "NYC or Remote (US)", "ONSITE NYC / REMOTE": an office or remote work,
 * read by the model as hybrid (55 of 1,197 posts to 2026-12-16 read
 * remote_region by rules before this).
 */
const officeOr = (segment: string) => {
  const parts = segment.replace(/\bw\//gi, ' ');
  const rest = parts
    .replace(/\([^)]*\)/g, ' ')
    .replace(REMOTE, ' ')
    .replace(/\b(?:fully|only|or)\b/gi, ' ');
  // A city, not a code read as one ("US/CA" isn't a city in California).
  const city = placeIn(rest)?.city;
  return (
    /\bor\b|\//i.test(parts) &&
    (OFFICE.test(rest) || (city != null && !/^[A-Z]{2}$/.test(city)))
  );
};

/**
 * "must be based in the US", "US only", "(remote US)": where a post's text
 * limits remote work.
 */
const AREA = String.raw`(?:US|USA|U\.S\.|United States|Canada|Europe|EU|UK|North America|the Americas|LATAM|APAC|EMEA)(?!\w)`;
const AREAS = String.raw`${AREA}(?:\s*(?:/|,|or|and|&)\s*${AREA})*`;
const LIMITED = new RegExp(
  String.raw`\b(?:based in|located in|reside in|live in|within|eligible to work in)\s+(?:the\s+)?(${AREAS})|\b(US|USA|EU|UK)[- ]only\b|\bremote[\s,(:–-]+(?:in\s+)?(${AREAS})(?=\s*(?:[).,;:]|$|only\b|based\b))`,
  'i'
);

/**
 * How the job is worked, and where remote work is allowed, as the model
 * read 1,111 posts to 2026-12-13: hybrid whenever the header says it (even
 * beside "remote"), on-site for a bare place, and plain "remote" from a
 * placed office as remote within that office's country.
 */
export const remoteOf = (
  header: string,
  text = '',
  placed: string | null = null
) => {
  const timezones =
    [...header.matchAll(TZ)].map((m) => m[0]).join(', ') || null;
  const remoteSegment = header.split('|').find((s) => REMOTE.test(s)) ?? '';
  const scope: RemoteScope =
    HYBRID.test(header) || officeOr(remoteSegment)
      ? 'hybrid'
      : remoteSegment
      ? 'remote_region'
      : OFFICE.test(header) || placed
      ? 'onsite'
      : 'unspecified';
  if (scope !== 'remote_region')
    return { remote: scope, remoteRegions: [], timezones };
  // "Remote | Data (Remote, Europe) | Product (Remote, EU/US)": every part.
  const each = header
    .split('|')
    .filter((s) => REMOTE.test(s))
    .map(regionsIn);
  let regions: string[] | 'everywhere' = each.includes('everywhere')
    ? 'everywhere'
    : each.flatMap((r) => (r === 'everywhere' ? [] : r));
  if (regions !== 'everywhere' && regions.length === 0) {
    const limit = LIMITED.exec(text);
    regions = limit
      ? regionsIn(limit[1] ?? limit[2] ?? limit[3] ?? '')
      : placed
      ? [placed]
      : [];
  }
  if (regions === 'everywhere' || (regions.length === 0 && !timezones))
    return { remote: 'remote_global' as const, remoteRegions: [], timezones };
  return { remote: scope, remoteRegions: [...new Set(regions)], timezones };
};
