import type { RemoteScope } from '@repo/api';
import { EVERYWHERE, REGIONS, countryCodeOf } from '../regions';

export const REMOTE = /\bremote\b|\bwfh\b|\bdistributed\b/i;
export const OFFICE = /\bon-?site\b|\bon site\b|\bin[- ](?:office|person)\b/i;
export const HYBRID =
  /\bhybrid\b|\bpart(?:ly)? remote\b|\b\d(?:\s?[-–]\s?\d)?\+? days?\b[^|]{0,30}\b(?:office|on-?site|in person)|\b(?:office|on-?site)[^|]{0,20}\b\d(?:\s?[-–]\s?\d)? days?\b/i;

const TZ =
  /\b(?:UTC|GMT|CET|CEST|EET|WET|BST|EST|EDT|CST|CDT|MST|MDT|PST|PDT|ET|PT|CT|MT|IST|AEST|JST)(?:\s?[+±-]\s?\d{1,2}(?::?\d{2})?)?(?:\s?(?:to|-|–)\s?(?:UTC|GMT)?\s?[+±-]?\s?\d{1,2})?\b/g;

/** Words around a remote region that aren't one. */
const FILLER =
  /\b(?:remote|only|based|preferred|friendly|time ?zones?|ok|possible|first|work|from|anywhere in|in|the)\b|\d+%|[()[\]]/gi;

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

/** "must be based in the US", "US only": where a post's text limits remote work. */
const LIMITED =
  /\b(?:based in|located in|reside in|live in|within|eligible to work in)\s+(?:the\s+)?(US|USA|U\.S\.|United States|Canada|Europe|EU|UK|North America|the Americas)\b|\b(US|USA|EU|UK)[- ]only\b/i;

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
  const scope: RemoteScope = HYBRID.test(header)
    ? 'hybrid'
    : remoteSegment
    ? 'remote_region'
    : OFFICE.test(header) || placed
    ? 'onsite'
    : 'unspecified';
  if (scope !== 'remote_region')
    return { remote: scope, remoteRegions: [], timezones };
  let regions = regionsIn(remoteSegment);
  if (regions !== 'everywhere' && regions.length === 0) {
    const limit = LIMITED.exec(text);
    regions = limit
      ? regionsIn(limit[1] ?? limit[2] ?? '')
      : placed
      ? [placed]
      : [];
  }
  if (regions === 'everywhere' || (regions.length === 0 && !timezones))
    return { remote: 'remote_global' as const, remoteRegions: [], timezones };
  return { remote: scope, remoteRegions: [...new Set(regions)], timezones };
};
