import type { JobPreferences, SeekingPost } from '@repo/api';
import { skillKey, skillName } from '@repo/jobs';
import { resumeSkillNames } from './market';
import { countryName } from './slug';

/** Template lines the resume or preferences can't fill: the person adds them. */
export type SeekingGap = SeekingPost['gaps'][number];

/** The most technologies listed: a post is read at a glance. */
export const MAX_TECHNOLOGIES = 20;
const MAX_ABOUT = 400;

const text = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

const field = (o: unknown, key: string): unknown =>
  typeof o === 'object' && o !== null
    ? (o as Record<string, unknown>)[key]
    : undefined;

/** "Berlin, Germany" from basics.location (or an older plain-text location). */
const locationOf = (basics: unknown): string => {
  const location = field(basics, 'location');
  if (typeof location === 'string') return location.trim();
  const city = text(field(location, 'city'));
  const region = text(field(location, 'region'));
  const code = text(field(location, 'countryCode')).toUpperCase();
  const country = /^[A-Z]{2}$/.test(code) ? countryName(code) : code;
  return [city, region !== city ? region : '', country]
    .filter(Boolean)
    .join(', ');
};

/** What the job preferences say about remote work, when they say anything. */
const remoteOf = (workplaces: JobPreferences['workplaces']): string => {
  if (workplaces.length === 0) return '';
  const remote = workplaces.some((w) => w.startsWith('remote'));
  const office = workplaces.some((w) => w === 'onsite' || w === 'hybrid');
  if (remote && office) return 'Yes, or on site';
  return remote ? 'Yes' : 'No';
};

/** Skills once each, in the resume's order, by their usual names. */
const technologiesOf = (resume: unknown): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const name of resumeSkillNames(resume)) {
    const key = skillKey(name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(skillName(name));
  }
  return out.slice(0, MAX_TECHNOLOGIES);
};

/** The label, and the summary's opening up to MAX_ABOUT characters. */
const aboutOf = (basics: unknown): string => {
  const label = text(field(basics, 'label'));
  const summary = text(field(basics, 'summary')).replace(/\s+/g, ' ');
  const cut =
    summary.length <= MAX_ABOUT
      ? summary
      : `${summary.slice(0, summary.lastIndexOf(' ', MAX_ABOUT))}…`;
  return [label, cut].filter(Boolean).join('. ');
};

/**
 * A "Who wants to be hired?" post in the thread's own format (Location,
 * Remote, Willing to relocate, Technologies, Résumé/CV, Email), from the
 * resume and job preferences, with the public page as the résumé. Lines are
 * separated by blank lines, since Hacker News joins single line breaks.
 * Nothing is guessed: what neither says is left for the person to fill in,
 * and named in `gaps`.
 */
export function seekingPost(
  resume: unknown,
  pageUrl: string,
  preferences: Pick<JobPreferences, 'workplaces'>
): { text: string; gaps: SeekingGap[] } {
  const basics = field(resume, 'basics');
  const location = locationOf(basics);
  const remote = remoteOf(preferences.workplaces);
  const technologies = technologiesOf(resume).join(', ');
  const email = text(field(basics, 'email'));
  const gaps: SeekingGap[] = [
    ...(location ? [] : (['location'] as const)),
    ...(remote ? [] : (['remote'] as const)),
    'relocate' as const,
    ...(technologies ? [] : (['technologies'] as const)),
    ...(email ? [] : (['email'] as const)),
  ];
  const about = aboutOf(basics);
  const lines = [
    `Location: ${location}`,
    `Remote: ${remote}`,
    'Willing to relocate: ',
    `Technologies: ${technologies}`,
    `Résumé/CV: ${pageUrl}`,
    `Email: ${email}`,
    ...(about ? [about] : []),
  ];
  return { text: lines.map((l) => l.trimEnd()).join('\n\n'), gaps };
}
