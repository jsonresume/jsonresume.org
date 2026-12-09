/**
 * What a link may ask Pathways' copilot on arrival
 * (/dashboard/pathways?do=tailor&job=123): only these, worded here from
 * plain ids. The copilot can change the resume and the account, and a
 * question that comes in a link is sent as the person's own; free text in
 * the link (the old ?ask=) let anyone write that question for them.
 */
export const PATHWAYS_ASKS = [
  'tailor',
  'cover-letter',
  'interview',
  'tailor-variant',
  'cover-letter-latest',
  'interview-next',
] as const;
export type PathwaysAskKind = (typeof PATHWAYS_ASKS)[number];

export interface PathwaysAsk {
  readonly do: PathwaysAskKind;
  /** A Hacker News item id. */
  readonly job?: string;
  /** A resume variant's slug. */
  readonly variant?: string;
}

const isAskKind = (value: string): value is PathwaysAskKind =>
  (PATHWAYS_ASKS as ReadonlyArray<string>).includes(value);

const JOB = /^\d{1,12}$/;
const SLUG = /^[a-z0-9][a-z0-9-]{0,62}$/;

const job = (id: string) => `job ${id} on jsonresume.org`;

/** The question a link asks, or undefined when it isn't one of ours. */
export const pathwaysQuestion = (ask: {
  do?: string | null;
  job?: string | null;
  variant?: string | null;
}): string | undefined => {
  const id = ask.job && JOB.test(ask.job) ? ask.job : undefined;
  const slug = ask.variant && SLUG.test(ask.variant) ? ask.variant : undefined;
  switch (ask.do) {
    case 'tailor':
      return id
        ? `Tailor my resume to ${job(id)}. Show me each change before saving.`
        : undefined;
    case 'cover-letter':
      return id
        ? `Write a cover letter for ${job(id)}, from my resume.`
        : undefined;
    case 'interview':
      return id
        ? `Give me a mock interview for ${job(
            id
          )}, one question at a time, with feedback.`
        : undefined;
    case 'tailor-variant':
      return id && slug
        ? `Tailor my resume variant "${slug}" for ${job(
            id
          )}: reorder and reword my highlights and skills to fit it, keeping everything true. Show me each change before saving.`
        : undefined;
    case 'cover-letter-latest':
      return 'Write a cover letter for the job I marked interested most recently.';
    case 'interview-next':
      return 'Give me a mock interview for my next role, one question at a time.';
    default:
      return undefined;
  }
};

/** The query that names an ask: do=…&job=…&variant=… */
export const pathwaysQuery = (ask: PathwaysAsk) =>
  [
    ['do', ask.do],
    ['job', ask.job],
    ['variant', ask.variant],
  ]
    .filter((pair): pair is [string, string] => pair[1] !== undefined)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');

/** The link that asks it: /dashboard/pathways?do=…&job=…&variant=… */
export const pathwaysHref = (ask: PathwaysAsk) =>
  `/dashboard/pathways?${pathwaysQuery(ask)}`;

/** An ask read back from a query, when it is one of ours. */
export const pathwaysAskFrom = (query: {
  get: (key: string) => string | null;
}): PathwaysAsk | undefined => {
  const kind = query.get('do');
  const job = query.get('job') ?? undefined;
  const variant = query.get('variant') ?? undefined;
  if (!kind || !isAskKind(kind)) return undefined;
  const ask: PathwaysAsk = {
    do: kind,
    ...(job === undefined ? {} : { job }),
    ...(variant === undefined ? {} : { variant }),
  };
  return pathwaysQuestion(ask) === undefined ? undefined : ask;
};
