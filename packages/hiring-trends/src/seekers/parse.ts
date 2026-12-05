import { isKnownSkill, skillKey } from '@repo/jobs';
import { countryOf } from './countries';

/**
 * What a "Who wants to be hired?" post says, from its template lines
 * (Location / Remote / Willing to relocate / Technologies), which over 90%
 * of posts follow. Only these facts are kept: no names, emails or links.
 */
export interface SeekerFacts {
  country: string | null;
  remote: 'yes' | 'no' | 'unspecified';
  relocate: 'yes' | 'no' | 'unspecified';
  /** Skill keys (skillKey), each once. */
  skills: ReadonlyArray<string>;
}

const ENTITIES: Readonly<Record<string, string>> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#x27;': "'",
  '&#x2F;': '/',
  '&#39;': "'",
};

/** HN's comment HTML as lines of text. */
export const postLines = (html: string) =>
  html
    .replace(/<p>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&[#\w]+;/g, (e) => ENTITIES[e] ?? ' ')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

const NEXT_LABEL =
  /\s+(?:remote|willing to relocate|relocate|technologies|tech stack|skills|r[eé]sum[eé]|cv|email|e-mail|contact|location)\s*:/i;

/** The value of the first line labelled with one of `labels`. */
const field = (lines: ReadonlyArray<string>, labels: RegExp) => {
  for (const line of lines) {
    const m = new RegExp(
      `(?:^|[\\s|•·])\\W*(?:${labels.source})\\s*:\\s*(.*)$`,
      'i'
    ).exec(line);
    // Fields run together on one line: "Indore, India Remote: Yes".
    if (m) return (m[1] ?? '').split(NEXT_LABEL)[0]?.trim() ?? '';
  }
  return undefined;
};

const yesNo = (value: string | undefined): SeekerFacts['remote'] => {
  if (value === undefined) return 'unspecified';
  const v = value.toLowerCase();
  if (/^(yes|y\b|remote|open|sure|preferred|definitely|absolutely)/.test(v))
    return 'yes';
  if (/^(no|n\b|not|on[- ]?site only|in[- ]?person)/.test(v)) return 'no';
  return 'unspecified';
};

/** Words closing a list rather than naming a skill ("Go, Rust, etc."). */
const FILLER = new Set([
  'etc',
  'etc.',
  'and more',
  'more',
  'others',
  'and others',
  'many more',
  'misc',
  'various',
  '...',
]);

/**
 * A name's keys: "HTML/CSS" is HTML and CSS when both are known skills,
 * while "CI/CD" (a known skill) and "TCP/IP" (parts not known) stay whole.
 */
const keysOf = (name: string): string[] => {
  const key = skillKey(name);
  if (!key || FILLER.has(key)) return [];
  if (isKnownSkill(key) || !name.includes('/')) return [key];
  const parts = name.split('/').map((part) => skillKey(part.trim()));
  return parts.length > 1 && parts.every(isKnownSkill) ? parts : [key];
};

/** "TypeScript, React (5y); Go / gRPC" → keys, at most 60. */
export const skillsOf = (value: string) => {
  const keys = new Set<string>();
  for (const raw of value.split(/[,;|•·]|\s+-\s+/)) {
    const name = raw.replace(/\(.*?\)/g, '').trim();
    // A sentence rather than a skill ("worked on payments at a fintech").
    if (!name || name.length > 40 || name.split(/\s+/).length > 4) continue;
    for (const key of keysOf(name)) keys.add(key);
    if (keys.size >= 60) break;
  }
  return [...keys];
};

export function seekerFacts(html: string): SeekerFacts | undefined {
  const lines = postLines(html);
  const location = field(lines, /location/);
  const technologies = field(
    lines,
    /technologies|tech stack|skills|stack|tech/
  );
  if (location === undefined && technologies === undefined) return undefined;
  return {
    country: location ? countryOf(location) : null,
    remote: yesNo(field(lines, /remote/)),
    relocate: yesNo(field(lines, /willing to relocate|relocate|relocation/)),
    skills: technologies ? skillsOf(technologies) : [],
  };
}
