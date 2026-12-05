import {
  compose,
  optional,
  type EmailLinks,
  type EmailStat,
} from '@repo/accounts';
import type { Overview } from '@repo/api';

const regions = new Intl.DisplayNames(['en'], { type: 'region' });
const country = (code: string) => {
  try {
    return /^[A-Z]{2}$/.test(code) ? regions.of(code) ?? code : code;
  } catch {
    return code;
  }
};

/** "1m 20s", "45s". */
export const duration = (seconds: number) => {
  const s = Math.round(seconds);
  return s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`;
};

/** 1,834: big numbers grouped, as people read them. */
const count = (n: number) => n.toLocaleString('en');

const month = new Intl.DateTimeFormat('en', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** How the account signs in, when it isn't obvious: a GitHub login or a password. */
export interface SignIn {
  github: string | null;
  password: boolean;
}

/**
 * The way back in. 110 of December's 146 reports went to GitHub-only
 * accounts; of 11 people their link sent to the sign-in page, 3 went on
 * to Getting started and 3 left.
 */
export const signInLine = ({ github, password }: SignIn) =>
  github === null
    ? 'You sign in with this email address.'
    : password
    ? `You sign in with GitHub (as ${github}) or this email address.`
    : `You sign in with GitHub, as ${github}.`;

const people = (n: number) => (n === 1 ? '1 person' : `${count(n)} people`);

/** How this month compares: "up from 12", "down from 30", or nothing. */
export const versus = (now: number, before: number) =>
  before === 0 || now === before
    ? undefined
    : `${now > before ? 'up' : 'down'} from ${count(before)}`;

/** "google.com (12), Direct (9) and github.com (3)". */
const listed = (rows: Overview['referrers'], name = (s: string) => s) => {
  const parts = rows.slice(0, 3).map((r) => `${name(r.label)} (${r.value})`);
  return parts.length <= 1
    ? parts.join('')
    : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
};

/**
 * The report: who read the resume in the last 30 days, and from where.
 * `stale`: when the resume last changed, given only when that was over
 * half a year ago, so people being read know theirs may be out of date.
 * `showing: false`: the page has nothing to show now (its gist went), so
 * the report says so first: 4 of December's went to pages that were 404.
 */
export function reportEmail(
  who: {
    to: string;
    username: string;
    site: string;
    showing?: boolean;
    signIn?: SignIn;
  },
  overview: Overview,
  links: EmailLinks,
  stale?: Date
) {
  const { totals, previous } = overview;
  const { site, username } = who;
  const gone = who.showing === false;
  const change = versus(totals.visitors, previous.visitors);
  const figures: Array<EmailStat> = [
    {
      value: count(totals.visitors),
      label: totals.visitors === 1 ? 'reader' : 'readers',
      ...(change ? { note: change } : {}),
    },
    { value: count(totals.views), label: 'page views' },
    ...(totals.medianSeconds > 0
      ? [{ value: duration(totals.medianSeconds), label: 'typical read' }]
      : []),
    // No downloads: in the 30 days to 2026-12-01, 40,704 of 42,640 were
    // collectors and API keys, not browsers, and some of the rest only pose
    // as one. A count here reads as recruiters; the dashboard names them.
  ];
  const from = listed(overview.referrers);
  const where = listed(overview.countries, country);
  return compose({
    to: who.to,
    site,
    campaign: 'report',
    // Sent in the first week of a month, about the 30 days before it.
    subject: gone
      ? `${people(
          totals.visitors
        )} looked for your resume, but it isn’t showing`
      : `${people(totals.visitors)} read your resume in the past month`,
    preview: [
      change ? `That’s ${change}.` : '',
      from && `Most came from ${from}.`,
    ]
      .filter(Boolean)
      .join(' '),
    heading: `${people(totals.visitors)} read your resume`,
    intro: [
      `In the last 30 days, ${site.replace(
        /^https?:\/\//,
        ''
      )}/@${username} had ${count(totals.views)} ${
        totals.views === 1 ? 'view' : 'views'
      } from ${people(totals.visitors)}. Your own visits aren’t counted.`,
      ...(who.signIn ? [signInLine(who.signIn)] : []),
    ],
    stats: figures,
    action: {
      label: 'See all your numbers',
      // GitHub-only accounts: the sign-in page, if it's shown, says so.
      url: `${site}/dashboard${
        who.signIn?.github && !who.signIn.password ? '?via=github' : ''
      }`,
    },
    ...(gone
      ? {
          items: [
            {
              title: 'Your page isn’t showing a resume now',
              text: 'Visitors now see that there’s no resume here: we can’t read a public resume.json gist on your GitHub. Make the gist public again, or save a resume here.',
              url: `${site}/dashboard/resume`,
            },
          ],
        }
      : stale
      ? {
          items: [
            {
              title: `Last updated ${month.format(stale)}`,
              text: 'People are reading it, so it’s worth a look: a new job, skill or date since then?',
              url: `${site}/dashboard/editor`,
            },
          ],
        }
      : {}),
    outro: [
      ...(from ? [`Where they came from: ${from}.`] : []),
      ...(where ? [`Where they were: ${where}.`] : []),
    ],
    ...optional(
      'You get this early each month, only when someone read your resume.',
      links
    ),
  });
}
